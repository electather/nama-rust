use std::{sync::Arc, time::Duration};

use nama_plugin_api::metadata::{ExternalId, ExternalIds};

use tempfile::TempDir;

use super::{Suggestion, heaviest};
use crate::{
    browse::{
        Browsing, Featured, Target,
        tests::{KNIGHT_TMDB_ID, ada, knight_episode, knight_match, library, store},
    },
    db::{self, Database},
    home_rows::Suggested,
    library::{
        Contents, Libraries, LibraryKind, Metadata, Progress,
        fixture::{MatchedMovie, movies_library, tmdb_movie},
    },
    plugins::ExtensionPoints,
};

const DAY: i64 = 24 * 60 * 60;

#[tokio::test]
async fn it_never_lists_more_than_five_titles() {
    let (data, folder) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
    let db = Arc::new(Database::open(data.path()).await.unwrap());
    let library = movies_library(&db, folder.path()).await;
    let root = folder.path().canonicalize().unwrap();
    let contents = Contents::new(Arc::clone(&db));
    for tmdb in 1..=6 {
        let path = root.join(format!("{tmdb}.mkv"));
        let matched = tmdb_movie(tmdb, &format!("Movie {tmdb}"));
        MatchedMovie::store(&contents, library, path.to_str().unwrap(), matched).await;
    }

    let featured = Browsing::new(Arc::clone(&db), ExtensionPoints::default())
        .everything()
        .featured(ada(&db).await, &Suggested::new())
        .await
        .unwrap();

    assert_eq!(featured.len(), 5, "six added just now");
}

#[tokio::test]
async fn a_title_two_libraries_know_by_different_ids_is_listed_once() {
    let data = tempfile::tempdir().unwrap();
    let db = Arc::new(Database::open(data.path()).await.unwrap());
    let contents = Contents::new(Arc::clone(&db));
    let ids = ExternalIds::from_iter([ExternalId::tmdb(1), ExternalId::tvdb(9)]);
    let folders = [tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap()];
    for (folder, sources) in folders.iter().zip([["tmdb", "tvdb"], ["tvdb", "tmdb"]]) {
        let library = movies_library(&db, folder.path()).await;
        let sources = sources.map(str::to_owned).to_vec();
        Libraries::new(Arc::clone(&db))
            .set_title_sources(library, sources)
            .await
            .unwrap();
        let path = folder.path().canonicalize().unwrap().join("Alien.mkv");
        let matched = Metadata {
            ids: ids.clone(),
            ..tmdb_movie(1, "Alien")
        };
        MatchedMovie::store(&contents, library, path.to_str().unwrap(), matched).await;
    }

    let featured = Browsing::new(Arc::clone(&db), ExtensionPoints::default())
        .everything()
        .featured(ada(&db).await, &Suggested::new())
        .await
        .unwrap();

    assert_eq!(
        featured.len(),
        1,
        "one Library knows it by TMDB's id, the other by TVDB's"
    );
}

/// A Library of the Movies of TMDB ids 1 to `count`, each added just now, Ada's id, and the
/// Movies in TMDB id order.
async fn movies_added_now(count: i64) -> (Vec<TempDir>, Arc<Database>, i64, Vec<MatchedMovie>) {
    let (data, folder) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
    let db = Arc::new(Database::open(data.path()).await.unwrap());
    let library = movies_library(&db, folder.path()).await;
    let root = folder.path().canonicalize().unwrap();
    let contents = Contents::new(Arc::clone(&db));
    let mut movies = Vec::new();
    for tmdb in 1..=count {
        let path = root.join(format!("{tmdb}.mkv"));
        let matched = tmdb_movie(tmdb, &format!("Movie {tmdb}"));
        movies.push(MatchedMovie::store(&contents, library, path.to_str().unwrap(), matched).await);
    }
    let ada = ada(&db).await;
    (vec![data, folder], db, ada, movies)
}

/// The first id of each title Featured would show of `suggestions`, in its order.
fn shown_ids(suggestions: Vec<Suggestion>) -> Vec<String> {
    (heaviest(suggestions).iter())
        .map(|shown| shown.title.ids().next().unwrap().1.to_string())
        .collect()
}

fn halfway() -> Progress {
    Progress::new(1_000, 2_000).unwrap()
}

#[tokio::test]
async fn of_six_continue_watching_entries_only_the_latest_is_featured_and_only_for_two_days() {
    let (_dirs, db, ada, movies) = movies_added_now(6).await;
    let browse = Browsing::new(Arc::clone(&db), ExtensionPoints::default()).everything();
    for movie in &movies {
        browse.report(ada, movie.version, halfway()).await.unwrap();
    }
    let none = Suggested::new();

    let next_day = browse
        .suggestions(ada, &none, db::now() + DAY)
        .await
        .unwrap();
    let three_days_on = (browse.suggestions(ada, &none, db::now() + 3 * DAY))
        .await
        .unwrap();

    assert_eq!(shown_ids(next_day), ["tmdb-6"], "the one changed last");
    assert_eq!(shown_ids(three_days_on), Vec::<String>::new());
}

#[tokio::test]
async fn a_show_with_an_episode_added_since_it_was_watched_ranks_above_a_title_added_with_it() {
    let dirs = [(); 3].map(|()| tempfile::tempdir().unwrap());
    let db = Arc::new(Database::open(dirs[0].path()).await.unwrap());
    let (shows, root) = library(&db, "Shows", LibraryKind::Shows, &dirs[1]).await;
    let pilot = vec![(knight_episode(1, 1), knight_match(7_001))];
    store(&db, shows, format!("{root}/S01E01.mkv"), pilot).await;
    let (ada, browse) = (
        ada(&db).await,
        Browsing::new(Arc::clone(&db), ExtensionPoints::default()).everything(),
    );
    let played = Target::Episode(ExternalId::tmdb(7_001));
    browse.mark(ada, shows, played, true).await.unwrap();

    db::advance_clock(Duration::from_secs(2));
    let second = vec![(knight_episode(1, 2), knight_match(7_002))];
    store(&db, shows, format!("{root}/S01E02.mkv"), second).await;
    MatchedMovie::new(&db, dirs[2].path(), tmdb_movie(1, "Alien")).await;
    // Past the resume slot's 2 days, so only its new Episode weighs the Show.
    let later = db::now() + 3 * DAY;
    let suggestions = (browse.suggestions(ada, &Suggested::new(), later))
        .await
        .unwrap();

    let knight = format!("tmdb-{KNIGHT_TMDB_ID}");
    assert_eq!(shown_ids(suggestions), [knight.as_str(), "tmdb-1"]);
}

#[tokio::test]
async fn past_the_fourteen_days_featured_fills_with_titles_the_user_hasnt_started() {
    let (_dirs, db, ada, movies) = movies_added_now(7).await;
    let browse = Browsing::new(Arc::clone(&db), ExtensionPoints::default()).everything();
    browse
        .report(ada, movies[0].version, halfway())
        .await
        .unwrap();
    let played = Target::Movie(ExternalId::tmdb(2));
    browse
        .mark(ada, movies[1].library, played, true)
        .await
        .unwrap();

    let later = db::now() + 15 * DAY;
    let suggestions = (browse.suggestions(ada, &Suggested::new(), later))
        .await
        .unwrap();

    let mut shown = shown_ids(suggestions);
    shown.sort();
    assert_eq!(shown, ["tmdb-3", "tmdb-4", "tmdb-5", "tmdb-6", "tmdb-7"]);
}

/// The TMDB ids of the Movies of `featured`, in its order.
fn tmdb_ids(featured: &[Featured]) -> Vec<String> {
    (featured.iter())
        .map(|featured| match featured {
            Featured::Movie { movie, .. } => movie.id.to_string(),
            Featured::Show { show, .. } => show.id.to_string(),
        })
        .collect()
}

#[tokio::test]
async fn a_plugins_suggestion_at_the_top_weight_outranks_the_kernels_and_one_it_cant_find_is_dropped()
 {
    let (_dirs, db, ada, movies) = movies_added_now(6).await;
    let browse = Browsing::new(Arc::clone(&db), ExtensionPoints::default()).everything();
    browse
        .report(ada, movies[1].version, halfway())
        .await
        .unwrap();
    let suggested: Suggested = [
        ((false, ExternalId::tmdb(1)), 1.0),
        ((false, ExternalId::tmdb(900)), 1.0),
    ]
    .into();

    let featured = browse.featured(ada, &suggested).await.unwrap();

    let ids = tmdb_ids(&featured);
    assert_eq!(ids[..2], ["tmdb-1", "tmdb-2"], "over the resume slot");
    assert_eq!(ids.len(), 5, "tmdb-900 is on no Library");
}

#[tokio::test]
async fn a_plugins_suggestion_at_no_weight_shows_only_with_fewer_than_five_others() {
    let (_dirs, db, ada, movies) = movies_added_now(6).await;
    let browse = Browsing::new(Arc::clone(&db), ExtensionPoints::default()).everything();
    // Played, and past the 14 days any of them counts as newly added, so only the Plugins weigh
    // them.
    for (tmdb, movie) in (1..).zip(&movies) {
        let played = Target::Movie(ExternalId::tmdb(tmdb));
        browse.mark(ada, movie.library, played, true).await.unwrap();
    }
    let later = db::now() + 15 * DAY;
    let at = |weights: &[(i64, f64)]| -> Suggested {
        (weights.iter())
            .map(|&(tmdb, weight)| ((false, ExternalId::tmdb(tmdb)), weight))
            .collect()
    };
    let five_others = at(&[(1, 0.0), (2, 0.1), (3, 0.1), (4, 0.1), (5, 0.1), (6, 0.1)]);
    let four_others = at(&[(1, 0.0), (2, 0.1), (3, 0.1), (4, 0.1), (5, 0.1)]);

    let with_five_others = browse.suggestions(ada, &five_others, later).await.unwrap();
    let with_four_others = browse.suggestions(ada, &four_others, later).await.unwrap();

    assert!(!shown_ids(with_five_others).contains(&"tmdb-1".to_owned()));
    let with_four_others = shown_ids(with_four_others);
    assert_eq!(with_four_others.len(), 5);
    assert_eq!(with_four_others.last().map(String::as_str), Some("tmdb-1"));
}
