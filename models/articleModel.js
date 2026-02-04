const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
	evaluation: {
		type: String,
		enum: ['like', 'dislike'],
	},
	content: {
		type: String,
		trim: true,
	},
	lastChangedAt: {
		type: Date,
		default: Date.now,
	},
});

const articleSchema = new mongoose.Schema({
	title: {
		type: String,
		required: [true, 'Title is required'],
		unique: true,
		minlength: [10, 'Title should be longer than 10 characters'],
	},
	theme: {
		type: String,
		required: true,
		enum: {
			values: ['trips', 'shopping', 'beauty', 'art', 'food'],
			message: '{VALUE} is not supported',
		},
	},
	description: {
		type: String,
		trim: true,
	},
	viewsCount: {
		type: Number,
		default: 0,
	},
	lastChangedAt: {
		type: Date,
		default: Date.now,
	},
	comments: [commentSchema],
});

articleSchema.set('toObject', { virtuals: true });
articleSchema.set('toJSON', { virtuals: true });

articleSchema.virtual('likesQuantity').get(function () {
	if (!this.comments) return 0;
	return this.comments.filter((c) => c.evaluation === 'like').length;
});

articleSchema.virtual('dislikesQuantity').get(function () {
	if (!this.comments) return 0;
	return this.comments.filter((c) => c.evaluation === 'dislike').length;
});

articleSchema.virtual('commentsCount').get(function () {
	return this.comments ? this.comments.length : 0;
});

articleSchema.virtual('rating').get(function () {
	const commentsCount = this.comments ? this.comments.length : 0;
	if (commentsCount === 0) return 1;
	const likes = this.comments.filter((c) => c.evaluation === 'like').length;
	const dislikes = this.comments.filter((c) => c.evaluation === 'dislike').length;
	return (likes - dislikes) / commentsCount + 1;
});

articleSchema.pre('save', function (next) {
	if (this.description && typeof this.description === 'string') {
		this.description = this.description.trim();
	}
	if (this.comments && this.comments.length) {
		this.comments.forEach((c) => {
			if (c.content && typeof c.content === 'string') c.content = c.content.trim();
			if (!c.lastChangedAt) c.lastChangedAt = Date.now();
		});
	}
	this.lastChangedAt = Date.now();
	next();
});

articleSchema.pre('findOneAndUpdate', function (next) {
	this.set({ lastChangedAt: Date.now() });
	next();
});

const Article = mongoose.model('Article', articleSchema);

module.exports = Article;
