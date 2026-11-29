//! Avatars: a User sets and removes their own, and a User with Manage Users anyone's, which every
//! signed-in User then sees in its `avatar_url`, over a real socket.

use crate::support::{custom_images, http, server};

use std::fs;

use connectrpc::client::{ClientConfig, HttpClient};
use custom_images::image;
use http::{Reply, fetch, send};
use http_body_util::Full;
use hyper::{Method, Request, body::Bytes};
use image::ImageFormat;
use nama_proto::nama::v1::{
    DeleteUserRequest, ListUsersRequest, Permission, Request as ApiRequest, RequestServiceClient,
    RevokeDeviceRequest, SignInServiceClient, UserServiceClient, WhoAmIRequest, WhoAmIResponse,
};
use nama_server::backup;
use server::{
    SignedIn, TestServer,
    requests::Requester,
    tmdb::{DARK, HEAT},
};

/// Where `user`'s Avatar is set and removed.
fn avatar_path(user: i64) -> String {
    format!("/users/{user}/avatar")
}

/// Sets `user`'s Avatar to `bytes`, as the User holding `token`.
#[expect(
    clippy::unwrap_used,
    reason = "a test helper fails its test by panicking"
)]
async fn set_avatar(server: &TestServer, token: &str, user: i64, bytes: &[u8]) -> Reply {
    let body = Full::new(Bytes::copy_from_slice(bytes));
    let request = Request::put(avatar_path(user)).body(body).unwrap();
    send(server, request, Some(token)).await
}

/// Removes `user`'s Avatar, as the User holding `token`.
#[expect(
    clippy::unwrap_used,
    reason = "a test helper fails its test by panicking"
)]
async fn remove_avatar(server: &TestServer, token: &str, user: i64) -> Reply {
    let request = Request::builder()
        .method(Method::DELETE)
        .uri(avatar_path(user))
        .body(Full::new(Bytes::new()))
        .unwrap();
    send(server, request, Some(token)).await
}

#[expect(
    clippy::unwrap_used,
    reason = "a test helper fails its test by panicking"
)]
async fn who_am_i(config: ClientConfig) -> WhoAmIResponse {
    SignInServiceClient::new(HttpClient::plaintext(), config)
        .who_am_i(WhoAmIRequest::default())
        .await
        .unwrap()
        .into_owned()
}

/// The `avatar_url` `WhoAmI` gives the User `who` themself.
async fn own_avatar_url(who: &SignedIn) -> String {
    who_am_i(who.client_config()).await.user.avatar_url.clone()
}

/// Each User's `avatar_url` in `ListUsers`, by User id.
#[expect(
    clippy::unwrap_used,
    reason = "a test helper fails its test by panicking"
)]
async fn listed_avatar_urls(config: ClientConfig) -> Vec<(i64, String)> {
    let listed = UserServiceClient::new(HttpClient::plaintext(), config)
        .list_users(ListUsersRequest::default())
        .await
        .unwrap()
        .into_owned();
    (listed.users.into_iter())
        .map(|user| (user.id, user.avatar_url))
        .collect()
}

async fn ann(server: &TestServer) -> SignedIn {
    server.user_with_default_permissions("Ann").await
}

#[tokio::test]
async fn a_non_square_avatar_is_served_to_any_signed_in_user_as_a_512_pixel_square() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;

    let uploaded = set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 1024, 768),
    )
    .await;
    let url = own_avatar_url(&ann).await;
    let fetched = fetch(&server, &url, Some(&server.admin_token)).await;

    assert_eq!(uploaded.status, 204);
    assert_eq!(fetched.status, 200, "{url}");
    assert_eq!(fetched.header("content-type"), "image/jpeg");
    assert_eq!(
        fetched.header("cache-control"),
        "private, max-age=31536000, immutable"
    );
    let stored = image::load_from_memory(&fetched.body).unwrap();
    assert_eq!((stored.width(), stored.height()), (512, 512));
}

#[tokio::test]
async fn only_the_square_copy_of_an_avatar_is_kept() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    let upload = image(ImageFormat::Png, 1024, 768);

    set_avatar(&server, &ann.token, ann.id, &upload).await;

    let kept: Vec<Vec<u8>> =
        fs::read_dir(server.data_dir().join("avatars").join(ann.id.to_string()))
            .unwrap()
            .map(|file| fs::read(file.unwrap().path()).unwrap())
            .collect();
    let fetched = fetch(&server, &own_avatar_url(&ann).await, Some(&ann.token)).await;
    assert_eq!(kept, [fetched.body]);
    let uploads = fs::read_dir(server.data_dir().join("uploads")).unwrap();
    assert_eq!(uploads.count(), 0);
}

#[tokio::test]
async fn a_user_without_an_avatar_has_an_empty_avatar_url() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;

    assert_eq!(own_avatar_url(&ann).await, "");
}

#[tokio::test]
async fn a_replaced_avatar_gets_a_new_url_and_the_old_one_stops_serving() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Jpeg, 40, 40),
    )
    .await;
    let first = own_avatar_url(&ann).await;

    let replaced = set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::WebP, 60, 30),
    )
    .await;
    let second = own_avatar_url(&ann).await;

    assert_eq!(replaced.status, 204);
    assert_ne!(first, second);
    assert_eq!(fetch(&server, &first, Some(&ann.token)).await.status, 404);
    assert_eq!(fetch(&server, &second, Some(&ann.token)).await.status, 200);
}

#[tokio::test]
async fn a_removed_avatar_clears_avatar_url_and_stops_serving() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let url = own_avatar_url(&ann).await;

    let removed = remove_avatar(&server, &ann.token, ann.id).await;

    assert_eq!(removed.status, 204);
    assert_eq!(own_avatar_url(&ann).await, "");
    assert_eq!(fetch(&server, &url, Some(&ann.token)).await.status, 404);
}

#[tokio::test]
async fn an_avatar_is_not_served_without_a_session() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let url = own_avatar_url(&ann).await;

    let fetched = fetch(&server, &url, None).await;

    assert_eq!(fetched.status, 401, "{url}");
}

#[tokio::test]
async fn a_bearer_caller_gets_a_signed_avatar_url_that_loads_with_no_session() {
    let server = TestServer::builder().start().await;
    let admin = who_am_i(server.client_config()).await.user.id;
    set_avatar(
        &server,
        &server.admin_token,
        admin,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;

    let url = who_am_i(server.bearer_client_config())
        .await
        .user
        .avatar_url
        .clone();

    assert!(url.starts_with("/media/signed/"), "{url}");
    assert_eq!(fetch(&server, &url, None).await.status, 200);
}

#[tokio::test]
async fn a_devices_users_carry_their_avatar_urls() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let url = own_avatar_url(&ann).await;
    server.user_with_default_permissions("Bob").await;
    let device = server.sign_in_on(&ann.token, "Bob").await;

    let device_users = who_am_i(server.client_config_as(&device))
        .await
        .device_users;

    let urls: Vec<(i64, &str)> = (device_users.iter())
        .map(|user| (user.id, user.avatar_url.as_str()))
        .collect();
    assert!(urls.contains(&(ann.id, url.as_str())), "{urls:?}");
    assert!(
        urls.iter()
            .any(|&(id, other)| id != ann.id && other.is_empty()),
        "{urls:?}"
    );
}

/// Ann, with an Avatar, and Bob signed in on one Device, which Bob then signs out of, leaving it
/// acting as neither (ADR 0106), with that Device's token and Ann's Avatar URL.
#[expect(
    clippy::unwrap_used,
    reason = "a test helper fails its test by panicking"
)]
async fn a_device_acting_as_none_of_its_users() -> (TestServer, String, String) {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let url = own_avatar_url(&ann).await;
    let bob = server.user_with_default_permissions("Bob").await;
    let device = server.sign_in_on(&ann.token, "Bob").await;
    let as_device = server.client_config_as(&device);
    let device_id = who_am_i(as_device.clone()).await.device.id;
    UserServiceClient::new(HttpClient::plaintext(), as_device)
        .revoke_device(RevokeDeviceRequest {
            user_id: Some(bob.id),
            device_id,
            ..Default::default()
        })
        .await
        .unwrap();
    (server, device, url)
}

#[tokio::test]
async fn a_device_acting_as_none_of_its_users_loads_their_avatars_for_its_user_picker() {
    let (server, device, url) = a_device_acting_as_none_of_its_users().await;

    let me = who_am_i(server.client_config_as(&device)).await;
    let fetched = fetch(&server, &url, Some(&device)).await;

    assert!(
        me.user.as_option().is_none(),
        "the Device still acts as a User"
    );
    let urls: Vec<&str> = (me.device_users.iter())
        .map(|user| user.avatar_url.as_str())
        .collect();
    assert_eq!(urls, [url.as_str()]);
    assert_eq!(fetched.status, 200, "{url}");
}

#[tokio::test]
async fn a_bearer_device_acting_as_none_of_its_users_gets_signed_avatar_urls() {
    let (server, device, _) = a_device_acting_as_none_of_its_users().await;
    let bearer = (server.anonymous_client_config())
        .with_default_header("authorization", format!("Bearer {device}"));

    let device_users = who_am_i(bearer).await.device_users;

    let url = &device_users[0].avatar_url;
    assert!(url.starts_with("/media/signed/"), "{url}");
    assert_eq!(fetch(&server, url, None).await.status, 200);
}

#[tokio::test]
async fn setting_or_removing_another_users_avatar_is_refused() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    let bob = server.user_with_default_permissions("Bob").await;
    set_avatar(
        &server,
        &bob.token,
        bob.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let url = own_avatar_url(&bob).await;

    let set = set_avatar(
        &server,
        &ann.token,
        bob.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let removed = remove_avatar(&server, &ann.token, bob.id).await;

    assert_eq!((set.status, removed.status), (404, 404));
    assert_eq!(own_avatar_url(&bob).await, url);
}

#[tokio::test]
async fn a_user_who_manages_users_sets_and_removes_another_users_avatar() {
    let server = TestServer::builder().start().await;
    let manager = server.user("Mia", &[Permission::ManageUsers]).await;
    let bob = server.user_with_default_permissions("Bob").await;

    let set = set_avatar(
        &server,
        &manager.token,
        bob.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let url = own_avatar_url(&bob).await;
    let removed = remove_avatar(&server, &manager.token, bob.id).await;

    assert_eq!((set.status, removed.status), (204, 204));
    assert_eq!(fetch(&server, &url, Some(&bob.token)).await.status, 404);
    assert_eq!(own_avatar_url(&bob).await, "");
}

#[tokio::test]
async fn setting_the_avatar_of_a_user_who_doesnt_exist_is_refused() {
    let server = TestServer::builder().start().await;

    let set = set_avatar(
        &server,
        &server.admin_token,
        999,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;

    let kept = fs::read_dir(server.data_dir().join("avatars").join("999"));
    assert_eq!(set.status, 404);
    assert_eq!(kept.map_or(0, Iterator::count), 0);
}

#[tokio::test]
async fn list_users_carries_each_users_avatar_url() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let admin = who_am_i(server.client_config()).await.user.id;

    let listed = listed_avatar_urls(server.client_config()).await;

    assert!(
        listed.contains(&(ann.id, own_avatar_url(&ann).await)),
        "{listed:?}"
    );
    assert!(listed.contains(&(admin, String::new())), "{listed:?}");
}

#[tokio::test]
async fn list_users_signs_avatar_urls_for_a_bearer_caller() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;

    let listed = listed_avatar_urls(server.bearer_client_config()).await;

    let (_, url) = (listed.iter()).find(|(id, _)| *id == ann.id).unwrap();
    assert!(url.starts_with("/media/signed/"), "{url}");
    assert_eq!(fetch(&server, url, None).await.status, 200);
}

#[tokio::test]
async fn an_svg_non_image_too_big_or_over_12_megapixel_avatar_is_refused_with_a_reason() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    let mut over_20_mib = image(ImageFormat::Png, 2, 3);
    over_20_mib.resize(20 * 1024 * 1024 + 1, 0);
    let svg = b"<svg xmlns='http://www.w3.org/2000/svg'/>".to_vec();

    for (bytes, status, reason) in [
        (svg, 415, "the file isn't a JPEG, PNG or WebP image"),
        (
            b"not an image".to_vec(),
            415,
            "the file isn't a JPEG, PNG or WebP image",
        ),
        (over_20_mib, 413, "the image is over 20 MiB"),
        (
            image(ImageFormat::Png, 4000, 3001),
            422,
            "the image is over 12 megapixels",
        ),
    ] {
        let refused = set_avatar(&server, &ann.token, ann.id, &bytes).await;

        assert_eq!(refused.status, status, "{reason}");
        assert_eq!(String::from_utf8_lossy(&refused.body), reason);
    }
    assert_eq!(own_avatar_url(&ann).await, "");
}

/// Each Requester of `request` with their `avatar_url`.
fn requester_avatars(request: &ApiRequest) -> Vec<(i64, &str)> {
    (request.requesters.iter())
        .map(|requester| (requester.user_id, requester.avatar_url.as_str()))
        .collect()
}

#[tokio::test]
async fn requesters_carry_their_avatar_urls_to_another_requester_and_a_request_manager() {
    let server = TestServer::builder().tmdb().start().await;
    let ann = server.user("Ann", &[Permission::Request]).await;
    let bob = server.user("Bob", &[Permission::Request]).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let url = own_avatar_url(&ann).await;
    server.requests(&ann).ask(HEAT).await;
    let id = server.requests(&bob).ask(HEAT).await.id;

    let as_bob = server.requests(&bob).get(id).await;
    let as_manager = server.admin_requests().list().await;

    let expected = [(ann.id, url.as_str()), (bob.id, "")];
    assert_eq!(requester_avatars(&as_bob), expected);
    assert_eq!(requester_avatars(&as_manager[0]), expected);
}

#[tokio::test]
async fn a_followed_shows_requesters_carry_their_avatar_urls() {
    let server = TestServer::builder().tmdb().start().await;
    let ann = server.user("Ann", &[Permission::Request]).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;

    let followed = server.requests(&ann).follow(DARK).await;

    let urls: Vec<&str> = (followed.requesters.iter())
        .map(|requester| requester.avatar_url.as_str())
        .collect();
    assert_eq!(urls, [own_avatar_url(&ann).await]);
}

#[tokio::test]
async fn a_bearer_caller_gets_signed_requester_avatar_urls() {
    let server = TestServer::builder().tmdb().start().await;
    let admin = who_am_i(server.client_config()).await.user.id;
    set_avatar(
        &server,
        &server.admin_token,
        admin,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    server.admin_requests().ask(HEAT).await;

    let bearer = RequestServiceClient::new(HttpClient::plaintext(), server.bearer_client_config());
    let listed = bearer.list().await;

    let url = &listed[0].requesters[0].avatar_url;
    assert!(url.starts_with("/media/signed/"), "{url}");
    assert_eq!(fetch(&server, url, None).await.status, 200);
}

#[tokio::test]
async fn deleting_a_user_deletes_their_avatar_and_its_url_stops_serving() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let url = own_avatar_url(&ann).await;

    UserServiceClient::new(HttpClient::plaintext(), server.client_config())
        .delete_user(DeleteUserRequest {
            user_id: ann.id,
            ..Default::default()
        })
        .await
        .unwrap();

    let fetched = fetch(&server, &url, Some(&server.admin_token)).await;
    assert_eq!(fetched.status, 404, "{url}");
    let kept = server.data_dir().join("avatars").join(ann.id.to_string());
    assert!(!kept.exists(), "{} is still there", kept.display());
}

#[tokio::test]
async fn a_backup_and_restore_keeps_avatars() {
    let server = TestServer::builder().start().await;
    let ann = ann(&server).await;
    set_avatar(
        &server,
        &ann.token,
        ann.id,
        &image(ImageFormat::Png, 40, 40),
    )
    .await;
    let url = own_avatar_url(&ann).await;
    let before = fetch(&server, &url, Some(&ann.token)).await;
    let elsewhere = tempfile::tempdir().unwrap();
    let (config, tar) = (
        elsewhere.path().join("nama.toml"),
        elsewhere.path().join("b.tar"),
    );

    backup::write(server.data_dir(), &config, &tar)
        .await
        .unwrap();
    let restored = tempfile::tempdir().unwrap();
    backup::restore(restored.path(), &config, &tar)
        .await
        .unwrap();
    let restored = TestServer::builder()
        .start_restored(restored, server.admin_token.clone())
        .await;

    let after = fetch(&restored, &url, Some(&ann.token)).await;
    assert_eq!(after.status, 200, "{url}");
    assert_eq!(after.body, before.body);
}
