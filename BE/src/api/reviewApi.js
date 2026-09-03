const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');

router.post('/', reviewController.createReview);
router.get('/user/:userId', reviewController.getReviewsByUser);
router.get('/summary/:userId', reviewController.getRatingSummary);

module.exports = router;
