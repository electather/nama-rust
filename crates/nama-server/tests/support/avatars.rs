//! Setting a User's Avatar, for the tests of what keeps and serves it.

use http_body_util::Full;
use hyper::{Request, body::Bytes};

use super::{
    http::{Reply, send},
    server::TestServer,
};

/// Where `user`'s Avatar is set and removed.
pub(crate) fn avatar_path(user: i64) -> String {
    format!("/users/{user}/avatar")
}

/// Sets `user`'s Avatar to `bytes`, as the User holding `token`.
#[expect(
    clippy::unwrap_used,
    reason = "a test helper fails its test by panicking"
)]
pub(crate) async fn set_avatar(server: &TestServer, token: &str, user: i64, bytes: &[u8]) -> Reply {
    let body = Full::new(Bytes::copy_from_slice(bytes));
    let request = Request::put(avatar_path(user)).body(body).unwrap();
    send(server, request, Some(token)).await
}
