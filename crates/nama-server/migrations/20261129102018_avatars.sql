-- Each User's Avatar, the one square copy the Server made of their upload. The bytes are in the
-- image store, under `avatars/<user id>/<version>`.
CREATE TABLE avatars (
    user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    -- Taken from the bytes, so its URL changes whenever it does.
    version TEXT NOT NULL,
    -- `image/jpeg`, or `image/png` for one with transparency.
    content_type TEXT NOT NULL
) STRICT;
