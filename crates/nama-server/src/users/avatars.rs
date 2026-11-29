//! Avatars: the picture a User uploads to stand for them on their Server (`GLOSSARY.md`).
//!
//! [`Avatars`] owns `avatars` (`AGENTS.md`). An Avatar is the body of one plain HTTP request
//! (ADR 0007): `PUT /users/<id>/avatar` sets it and `DELETE` there removes it, for the User
//! themself or a User with Manage Users. Only the square copy the image store makes of an upload
//! is kept, under a version taken from its bytes, and any signed-in User fetches it at its URL
//! under `/media/avatars/`.

use std::{collections::HashMap, io, sync::Arc};

use axum::{
    Extension, Router,
    body::Body,
    extract::{Path, Request, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, put},
};
use sqlx::error::DatabaseError;

use nama_proto::nama::v1::Permission;

use crate::{
    db::Database,
    images::{AVATARS_DIR, ImageStore, Received, UploadError},
    users::Caller,
};

/// The most pixels a side of an Avatar has: the largest any client shows it at, at 3x or so, which
/// each scales down from.
const SIDE: u32 = 512;

/// Each User's Avatar.
#[derive(Debug, Clone)]
pub(crate) struct Avatars {
    db: Arc<Database>,
    store: ImageStore,
}

/// Why an Avatar couldn't be set, removed or served.
#[derive(Debug, thiserror::Error)]
enum Error {
    #[error(transparent)]
    Upload(#[from] UploadError),
    #[error("image store error: {0}")]
    Io(#[from] io::Error),
    #[error("database error: {0}")]
    Database(#[from] sqlx::Error),
    /// There's no User whose Avatar it would be.
    #[error("there is no such User")]
    NoSuchUser,
    /// The task doing it panicked.
    #[error("the task failed: {0}")]
    Task(#[from] tokio::task::JoinError),
}

impl Avatars {
    /// The Avatars recorded in `db`, their bytes kept in `store`.
    pub(crate) fn new(db: Arc<Database>, store: ImageStore) -> Self {
        Self { db, store }
    }

    /// Where clients fetch each User's Avatar, by User id, for the Users who have one.
    // ponytail: reads every Avatar, one per User at most; query by id if a Server's Users grow to
    // thousands.
    pub(crate) async fn urls(&self) -> sqlx::Result<HashMap<i64, String>> {
        let rows = sqlx::query!("SELECT user_id, version FROM avatars")
            .fetch_all(self.db.reader())
            .await?;
        Ok((rows.into_iter())
            .map(|row| (row.user_id, url(row.user_id, &row.version)))
            .collect())
    }

    /// Sets `user`'s Avatar to the square copy of `body`, in place of any before.
    async fn set(&self, user: i64, body: Body) -> Result<(), Error> {
        let Received {
            version,
            content_type,
        } = (self.store)
            .receive_square(&[AVATARS_DIR, &user.to_string()], body, SIDE)
            .await?;
        let kept = version.clone();
        let written = self
            .db
            .write(move |tx| {
                Box::pin(async move {
                    let replaced =
                        sqlx::query_scalar!("SELECT version FROM avatars WHERE user_id = ?", user)
                            .fetch_optional(&mut **tx)
                            .await?;
                    sqlx::query!(
                        "INSERT INTO avatars (user_id, version, content_type) VALUES (?, ?, ?)
                         ON CONFLICT (user_id) DO UPDATE
                         SET version = excluded.version, content_type = excluded.content_type",
                        user,
                        kept,
                        content_type,
                    )
                    .execute(&mut **tx)
                    .await?;
                    Ok::<_, sqlx::Error>(replaced)
                })
            })
            .await;
        // Deleted while this arrived: no row names the file, nor any before it.
        if written.as_ref().is_err_and(is_foreign_key_violation) {
            self.delete_file(user, &version).await?;
            return Err(Error::NoSuchUser);
        }
        let replaced = written?;
        // The same picture again is the same version, which mustn't go.
        match replaced.filter(|old| *old != version) {
            Some(old) => self.delete_file(user, &old).await,
            None => Ok(()),
        }
    }

    /// Removes `user`'s Avatar, if they have one.
    async fn remove(&self, user: i64) -> Result<(), Error> {
        let removed = self
            .db
            .write(move |tx| {
                Box::pin(async move {
                    sqlx::query_scalar!(
                        "DELETE FROM avatars WHERE user_id = ? RETURNING version",
                        user
                    )
                    .fetch_optional(&mut **tx)
                    .await
                })
            })
            .await?;
        match removed {
            Some(version) => self.delete_file(user, &version).await,
            None => Ok(()),
        }
    }

    /// Deletes the stored Avatar of `user`, just deleted, whose `avatars` row went with them,
    /// logging a failure: their deletion already stands.
    pub(super) async fn user_deleted(&self, user: i64) {
        let user_dir = user.to_string();
        if let Err(err) = self.store.delete_dir(&[AVATARS_DIR, &user_dir]).await {
            tracing::error!(user, "could not delete a deleted User's Avatar: {err}");
        }
    }

    async fn delete_file(&self, user: i64, version: &str) -> Result<(), Error> {
        let user = user.to_string();
        Ok(self.store.delete(&[AVATARS_DIR, &user, version]).await?)
    }

    /// `user`'s Avatar as the answer to `request`, 404 unless `version` is its current one, since
    /// a browser keeps what it fetched at that URL for good.
    async fn serve(&self, user: i64, version: &str, request: Request) -> Result<Response, Error> {
        let current = sqlx::query!(
            "SELECT version, content_type FROM avatars WHERE user_id = ?",
            user
        )
        .fetch_optional(self.db.reader())
        .await?;
        let Some(current) = current.filter(|current| current.version == version) else {
            return Ok(StatusCode::NOT_FOUND.into_response());
        };
        let content_type = if current.content_type == "image/png" {
            "image/png"
        } else {
            "image/jpeg"
        };
        let user = user.to_string();
        let key = [AVATARS_DIR, &user, version];
        Ok(self.store.serve(&key, content_type, None, request).await?)
    }
}

/// Whether `err` is SQLite refusing a row naming a User who isn't there.
fn is_foreign_key_violation(err: &sqlx::Error) -> bool {
    (err.as_database_error()).is_some_and(DatabaseError::is_foreign_key_violation)
}

/// Where clients fetch the version `version` of `user`'s Avatar.
fn url(user: i64, version: &str) -> String {
    format!("/media/avatars/{user}/{version}")
}

/// Serves setting and removing Avatars under `/users/<id>/avatar`, and the Avatars under
/// `/media/avatars/<id>/<version>`. Who may fetch one is up to the layers the router is put
/// behind; who may set one, the caller themself or a User with Manage Users, is checked here.
pub(crate) fn router(avatars: Avatars) -> Router {
    Router::new()
        .route("/users/{user}/avatar", put(set).delete(remove))
        .route("/media/avatars/{user}/{version}", get(serve))
        .with_state(avatars)
}

/// Whether `caller` may set or remove `user`'s Avatar: their own, or anyone's with Manage Users.
// An Admin's too, unlike `managing::ensure_may_change`: that guards against taking over an Admin,
// which a picture can't do, and a manager must be able to take down an inappropriate one.
fn may_change(caller: &Caller, user: i64) -> bool {
    caller.user.id == user || caller.user.permissions.allow(Permission::ManageUsers)
}

async fn set(
    State(avatars): State<Avatars>,
    Extension(caller): Extension<Caller>,
    Path(user): Path<i64>,
    body: Body,
) -> Response {
    if !may_change(&caller, user) {
        return no_such_user();
    }
    // The write commits even if the client goes away, so deleting what it replaced must follow
    // (ADR 0029).
    let set = tokio::spawn(async move { avatars.set(user, body).await });
    match set.await.unwrap_or_else(|err| Err(err.into())) {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(Error::NoSuchUser) => no_such_user(),
        // Each refusal has a status of its own, which the web app tells the User.
        Err(Error::Upload(upload)) => match upload.refusal_status() {
            Some(status) => (status, upload.to_string()).into_response(),
            None => failed("set", &upload.into()),
        },
        Err(err) => failed("set", &err),
    }
}

async fn remove(
    State(avatars): State<Avatars>,
    Extension(caller): Extension<Caller>,
    Path(user): Path<i64>,
) -> Response {
    if !may_change(&caller, user) {
        return no_such_user();
    }
    let removed = tokio::spawn(async move { avatars.remove(user).await });
    match removed.await.unwrap_or_else(|err| Err(err.into())) {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(err) => failed("remove", &err),
    }
}

async fn serve(
    State(avatars): State<Avatars>,
    Path((user, version)): Path<(i64, String)>,
    request: Request,
) -> Response {
    match avatars.serve(user, &version, request).await {
        Ok(response) => response,
        Err(err) => failed("serve", &err),
    }
}

/// The refusal of a User who doesn't exist, and of another User's Avatar to a caller without
/// Manage Users, alike, so they can't learn which ids do.
fn no_such_user() -> Response {
    (StatusCode::NOT_FOUND, "there is no such User").into_response()
}

/// The response to a server-side failure to `what` an Avatar, whose cause is logged.
fn failed(what: &str, err: &Error) -> Response {
    tracing::error!("could not {what} an Avatar: {err}");
    StatusCode::INTERNAL_SERVER_ERROR.into_response()
}

#[cfg(test)]
#[path = "avatars_tests.rs"]
mod tests;
