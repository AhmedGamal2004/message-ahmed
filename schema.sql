-- Run this in your Neon SQL Editor to create the necessary tables

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    content TEXT NOT NULL,
    sender_name TEXT DEFAULT '',
    question TEXT DEFAULT '',
    question_category TEXT DEFAULT '',
    skip_count INT DEFAULT 0,
    type VARCHAR(10) DEFAULT 'text', -- 'text' or 'audio'
    title TEXT DEFAULT '',           -- Optional title
    artist TEXT DEFAULT '',          -- Optional artist
    cover_image TEXT DEFAULT '',
    lyrics TEXT DEFAULT '',
    description TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS settings (
    id INT PRIMARY KEY DEFAULT 1,
    name TEXT DEFAULT 'Ahmed Gamal',
    bio TEXT DEFAULT 'Video Editor | Content Creator',
    avatar TEXT, -- Base64 encoded image
    cover TEXT,  -- Base64 encoded image
    CONSTRAINT single_row CHECK (id = 1)
);

-- Initialize settings if not exists
INSERT INTO settings (id, name, bio)
VALUES (1, 'Ahmed Gamal', 'Video Editor | Content Creator')
ON CONFLICT (id) DO NOTHING;

-- If upgrading an existing messages table, run these safely:
ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender_name TEXT DEFAULT '';
ALTER TABLE messages ADD COLUMN IF NOT EXISTS question TEXT DEFAULT '';
ALTER TABLE messages ADD COLUMN IF NOT EXISTS question_category TEXT DEFAULT '';
ALTER TABLE messages ADD COLUMN IF NOT EXISTS skip_count INT DEFAULT 0;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS cover_image TEXT DEFAULT '';
ALTER TABLE messages ADD COLUMN IF NOT EXISTS lyrics TEXT DEFAULT '';
ALTER TABLE messages ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
