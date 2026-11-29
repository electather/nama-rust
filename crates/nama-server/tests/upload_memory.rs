//! An upload, a Custom Image's or an Avatar's, is written to disk as it arrives, never held whole
//! in memory. Alone in its binary, and each test in its own process under nextest, so the
//! allocator it counts with sees no other test's work.

#[path = "support/browsing.rs"]
#[expect(dead_code, reason = "this binary uses only some of the fixture")]
mod browsing;
#[expect(dead_code, reason = "this binary uses only some of the fixture")]
#[path = "support/http.rs"]
mod http;
#[expect(dead_code, reason = "this binary uses only some of the fixture")]
#[path = "support/server.rs"]
mod server;

use std::{
    alloc::{GlobalAlloc, Layout, System},
    convert::Infallible,
    io::Cursor,
    sync::atomic::{AtomicUsize, Ordering},
};

use browsing::Fixture;
use futures_util::stream;
use http::send;
use http_body_util::StreamBody;
use hyper::{Request, body::Bytes, body::Frame};
use image::{ImageFormat, RgbImage};
use server::TestServer;

/// The system allocator, counting the bytes allocated now and the most there have been.
struct Counting;

static ALLOCATED: AtomicUsize = AtomicUsize::new(0);
static PEAK: AtomicUsize = AtomicUsize::new(0);

#[expect(
    unsafe_code,
    reason = "counting what the Server allocates needs a global allocator, which is unsafe to \
              implement; it only forwards to `System`"
)]
// SAFETY: each method hands the call to `System` unchanged and only counts the bytes.
unsafe impl GlobalAlloc for Counting {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        let now = ALLOCATED.fetch_add(layout.size(), Ordering::Relaxed) + layout.size();
        PEAK.fetch_max(now, Ordering::Relaxed);
        // SAFETY: the caller upholds `alloc`'s contract, which `System` shares.
        unsafe { System.alloc(layout) }
    }

    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        ALLOCATED.fetch_sub(layout.size(), Ordering::Relaxed);
        // SAFETY: the caller upholds `dealloc`'s contract, which `System` shares.
        unsafe { System.dealloc(ptr, layout) }
    }
}

#[global_allocator]
static COUNTING: Counting = Counting;

const MIB: usize = 1024 * 1024;

/// A 2 by 3 PNG padded to 20 MiB, the most an upload may have, in 1 MiB chunks. A PNG is read only
/// as far as its end, so what follows needn't be pixels.
#[expect(
    clippy::unwrap_used,
    reason = "a test helper fails its test by panicking"
)]
fn png_of_20_mib() -> impl Iterator<Item = Result<Frame<Bytes>, Infallible>> {
    let mut png = Cursor::new(Vec::new());
    RgbImage::new(2, 3)
        .write_to(&mut png, ImageFormat::Png)
        .unwrap();
    let mut start = png.into_inner();
    start.resize(MIB, 0);
    (0..20).map(move |i| {
        let chunk = if i == 0 { start.clone() } else { vec![0; MIB] };
        Ok(Frame::data(Bytes::from(chunk)))
    })
}

#[tokio::test]
async fn a_20_mib_upload_does_not_raise_memory_by_20_mib() {
    let fx = Fixture::alien().await;
    // Resizing off, so the upload makes no copies ahead: each reads the whole image, after the
    // 204 but often before PEAK is read, which lifted it by the upload's size (#2184).
    fx.server.set_image_settings(false, None).await;
    let request = Request::put("/custom-images/movie/tmdb-348/backdrop")
        .body(StreamBody::new(stream::iter(png_of_20_mib())))
        .unwrap();
    let before = ALLOCATED.load(Ordering::Relaxed);
    PEAK.store(before, Ordering::Relaxed);

    let reply = send(&fx.server, request, Some(&fx.server.admin_token)).await;

    assert_eq!(reply.status, 204);
    let raised = PEAK.load(Ordering::Relaxed) - before;
    assert!(raised < 10 * MIB, "memory rose by {} MiB", raised / MIB);
}

#[tokio::test]
async fn a_20_mib_avatar_upload_does_not_raise_memory_by_20_mib() {
    let server = TestServer::builder().start().await;
    let ann = server.user_with_default_permissions("Ann").await;
    let request = Request::put(format!("/users/{}/avatar", ann.id))
        .body(StreamBody::new(stream::iter(png_of_20_mib())))
        .unwrap();
    let before = ALLOCATED.load(Ordering::Relaxed);
    PEAK.store(before, Ordering::Relaxed);

    let reply = send(&server, request, Some(&ann.token)).await;

    assert_eq!(reply.status, 204);
    let raised = PEAK.load(Ordering::Relaxed) - before;
    assert!(raised < 10 * MIB, "memory rose by {} MiB", raised / MIB);
}
