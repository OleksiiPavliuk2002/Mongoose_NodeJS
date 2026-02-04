const Article = require('../models/articleModel');

exports.getAllArticles = async (req, res) => {
    try {
        const queryObj = { ...req.query };
        const excludedFields = ['sort', 'fields', 'limit', 'page'];
        excludedFields.forEach((el) => delete queryObj[el]);

        let queryStr = JSON.stringify(queryObj);
        queryStr = queryStr.replace(/\b(gt|gte|lt|lte)\b/g, (match) => `$${match}`);
        const filter = JSON.parse(queryStr);

        let query = Article.find(filter);

        if (req.query.sort) {
            const sortBy = req.query.sort.split(',').join(' ');
            query = query.sort(sortBy);
        }

        if (req.query.fields) {
            const fields = req.query.fields.split(',').join(' ');
            query = query.select(fields);
        }

        if (req.query.limit) {
            const limit = parseInt(req.query.limit, 10) || 0;
            const page = parseInt(req.query.page, 10) || 1;
            const skip = (page - 1) * limit;
            query = query.skip(skip).limit(limit);
        }

        const articles = await query.exec();

        res.status(200).json({ status: 'success', data: { count: articles.length, articles } });
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
};

exports.getArticle = async (req, res) => {
    try {
        const article = await Article.findById(req.params.id);
        if (!article) return res.status(404).json({ status: 'fail', message: 'Not found' });
        res.status(200).json({ status: 'success', data: { article } });
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
};

exports.postArticle = async (req, res) => {
    try {
        const newArticle = await Article.create(req.body);
        res.status(201).json({ status: 'success', data: { article: newArticle } });
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
};

exports.patchArticle = async (req, res) => {
    try {
        const updated = await Article.findByIdAndUpdate(req.params.id, req.body, {
            new: true,
            runValidators: true,
        });
        if (!updated) return res.status(404).json({ status: 'fail', message: 'Not found' });
        res.status(200).json({ status: 'success', data: { article: updated } });
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
};

exports.deleteArticle = async (req, res) => {
    try {
        await Article.findByIdAndDelete(req.params.id);
        res.status(204).send();
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
};

exports.threeMostLiked = async (req, res) => {
    try {
        const limit = parseInt(req.query.limit, 10) || 3;

        const pipeline = [
            {
                $addFields: {
                    commentsCount: { $size: { $ifNull: ['$comments', []] } },
                    evalSum: {
                        $reduce: {
                            input: { $ifNull: ['$comments', []] },
                            initialValue: 0,
                            in: {
                                $add: [
                                    '$$value',
                                    {
                                        $switch: {
                                            branches: [
                                                { case: { $eq: ['$$this.evaluation', 'like'] }, then: 1 },
                                                { case: { $eq: ['$$this.evaluation', 'dislike'] }, then: -1 },
                                            ],
                                            default: 0,
                                        },
                                    },
                                ],
                            },
                        },
                    },
                },
            },
            {
                $addFields: {
                    rating: {
                        $cond: [
                            { $gt: ['$commentsCount', 0] },
                            { $divide: ['$evalSum', '$commentsCount'] },
                            0,
                        ],
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    title: 1,
                    commentsCount: 1,
                    rating: 1,
                },
            },
            { $sort: { rating: -1, title: 1 } },
            { $limit: limit },
        ];

        const result = await Article.aggregate(pipeline).exec();
        res.status(200).json({ status: 'success', data: { count: result.length, result } });
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
};

exports.viewsCountByTheme = async (req, res) => {
    try {
        const result = await Article.aggregate([
            { $group: { _id: '$theme', views: { $sum: '$viewsCount' } } },
            { $sort: { views: -1 } },
        ]).exec();
        res.status(200).json({ status: 'success', data: { count: result.length, result } });
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
};
