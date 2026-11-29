use std::{io::Cursor, sync::Arc};

use axum::body::Body;
use image::{ImageFormat, RgbImage};

use super::{Avatars, Error};
use crate::{db::Database, images::ImageStore};

#[tokio::test]
async fn an_avatar_arriving_for_a_user_who_is_gone_is_refused_leaving_no_file() {
    let data = tempfile::tempdir().unwrap();
    let db = Arc::new(Database::open(data.path()).await.unwrap());
    let avatars = Avatars::new(Arc::clone(&db), ImageStore::new(data.path(), db));
    let mut png = Cursor::new(Vec::new());
    RgbImage::new(2, 3)
        .write_to(&mut png, ImageFormat::Png)
        .unwrap();

    let set = avatars.set(404, Body::from(png.into_inner())).await;

    assert!(matches!(set, Err(Error::NoSuchUser)), "{set:?}");
    assert!(!data.path().join("avatars").join("404").exists());
}
