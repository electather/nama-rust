use std::{io::Cursor, sync::Arc};

use axum::body::Body;
use image::{ImageFormat, RgbImage};

use super::Avatars;
use crate::{db::Database, images::ImageStore};

#[tokio::test]
async fn an_avatar_uploaded_for_a_user_deleted_meanwhile_leaves_no_file() {
    let data = tempfile::tempdir().unwrap();
    let db = Arc::new(Database::open(data.path()).await.unwrap());
    let avatars = Avatars::new(Arc::clone(&db), ImageStore::new(data.path(), db));
    let mut png = Cursor::new(Vec::new());
    RgbImage::new(2, 3)
        .write_to(&mut png, ImageFormat::Png)
        .unwrap();

    let set = avatars.set(404, Body::from(png.into_inner())).await;

    assert!(set.is_err());
    assert!(!data.path().join("avatars").join("404").exists());
}
