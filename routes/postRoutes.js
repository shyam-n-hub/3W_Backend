const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Post = require('../models/Post');
const authMiddleware = require('../middleware/authMiddleware');

// Multer configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const filetypes = /jpeg|jpg|png|gif/;
        const mimetype = filetypes.test(file.mimetype);
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());

        if (mimetype && extname) {
            return cb(null, true);
        }
        cb(new Error('Only image files are allowed'));
    }
});

// Create Post
router.post('/create', authMiddleware, upload.single('image'), async (req, res) => {
    try {
        const { text } = req.body;
        const image = req.file ? `/uploads/${req.file.filename}` : null;

        if (!text && !image) {
            return res.status(400).json({ message: 'Post must contain text or image' });
        }

        const post = new Post({
            userId: req.userId,
            username: req.user.name,
            text: text || '',
            image: image
        });

        await post.save();

        res.status(201).json({
            message: 'Post created successfully',
            post
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get All Posts
router.get('/', async (req, res) => {
    try {
        const posts = await Post.find()
            .sort({ createdAt: -1 })
            .populate('userId', 'name');

        res.json(posts);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Like Post
router.post('/:id/like', authMiddleware, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({ message: 'Post not found' });
        }

        const alreadyLiked = post.likes.some(like => like.userId.toString() === req.userId);

        if (alreadyLiked) {
            // Unlike
            post.likes = post.likes.filter(like => like.userId.toString() !== req.userId);
        } else {
            // Like
            post.likes.push({
                userId: req.userId,
                username: req.user.name
            });
        }

        await post.save();

        res.json({
            message: alreadyLiked ? 'Post unliked' : 'Post liked',
            post
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Comment on Post
router.post('/:id/comment', authMiddleware, async (req, res) => {
    try {
        const { text } = req.body;

        if (!text) {
            return res.status(400).json({ message: 'Comment text is required' });
        }

        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({ message: 'Post not found' });
        }

        post.comments.push({
            userId: req.userId,
            username: req.user.name,
            text
        });

        await post.save();

        res.json({
            message: 'Comment added successfully',
            post
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Update Post
router.put('/:id', authMiddleware, upload.single('image'), async (req, res) => {
    try {
        const { text } = req.body;
        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({ message: 'Post not found' });
        }

        // Check if user owns the post
        if (post.userId.toString() !== req.userId) {
            return res.status(403).json({ message: 'You can only edit your own posts' });
        }

        // Update text if provided
        if (text !== undefined) {
            post.text = text;
        }

        // Update image if new one is uploaded
        if (req.file) {
            post.image = `/uploads/${req.file.filename}`;
        }

        // Ensure at least text or image exists
        if (!post.text && !post.image) {
            return res.status(400).json({ message: 'Post must contain text or image' });
        }

        await post.save();

        res.json({
            message: 'Post updated successfully',
            post
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Delete Post
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({ message: 'Post not found' });
        }

        // Check if user owns the post
        if (post.userId.toString() !== req.userId) {
            return res.status(403).json({ message: 'You can only delete your own posts' });
        }

        await Post.findByIdAndDelete(req.params.id);

        res.json({
            message: 'Post deleted successfully'
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;
