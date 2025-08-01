class RecommendationEngine {
    constructor() {
        this.userPreferences = new Map();
        this.itemSimilarity = new Map();
        this.viewHistory = new Map();
        this.purchaseHistory = new Map();
    }

    validateInput(userId, itemId, action = null) {
        // Validate userId
        if (userId === undefined || userId === null) {
            throw new Error('UserId cannot be null or undefined');
        }
        if (typeof userId !== 'string' && typeof userId !== 'number') {
            throw new Error('UserId must be a string or number');
        }
        if (typeof userId === 'string' && userId.trim() === '') {
            throw new Error('UserId cannot be empty');
        }

        // Validate itemId
        if (itemId === undefined || itemId === null) {
            throw new Error('ItemId cannot be null or undefined');
        }
        if (typeof itemId !== 'string' && typeof itemId !== 'number') {
            throw new Error('ItemId must be a string or number');
        }
        if (typeof itemId === 'string' && itemId.trim() === '') {
            throw new Error('ItemId cannot be empty');
        }

        // Validate action
        if (action !== null && !['view', 'purchase'].includes(action)) {
            throw new Error('Invalid action type. Must be either "view" or "purchase"');
        }
    }

    trackUserBehavior(userId, itemId, action) {
        try {
            this.validateInput(userId, itemId, action);
            const timestamp = Date.now();
            
            // Validate and get history based on action type
            const historyMap = action === 'view' ? this.viewHistory : this.purchaseHistory;
            const history = historyMap.get(userId);
            
            // Ensure history is an array
            if (history && !Array.isArray(history)) {
                throw new Error(`Invalid history data for user ${userId}`);
            }
            
            // Create or update history
            const updatedHistory = history || [];
            if (updatedHistory.length >= 1000) {
                // Prevent memory issues by limiting history size
                updatedHistory.shift(); // Remove oldest entry
            }
            
            updatedHistory.push({ 
                itemId, 
                timestamp,
                actionType: action // Store action type for better tracking
            });
            
            historyMap.set(userId, updatedHistory);
            
            // Update preferences for purchases
            if (action === 'purchase') {
                this.updateUserPreferences(userId, itemId);
            }
        } catch (error) {
            console.error('Error in trackUserBehavior:', error.message);
            throw error;
        }
    }

    updateUserPreferences(userId, itemId) {
        try {
            this.validateInput(userId, itemId);
            const preferences = this.userPreferences.get(userId) || new Map();
            const currentScore = preferences.get(itemId) || 0;
            preferences.set(itemId, currentScore + 1);
            this.userPreferences.set(userId, preferences);
        } catch (error) {
            console.error('Error in updateUserPreferences:', error.message);
            throw error;
        }
    }

    validateItemData(item) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
            throw new Error('Invalid item data: must be a non-null object');
        }

        // Validate id
        if (!item.id || (typeof item.id !== 'string' && typeof item.id !== 'number')) {
            throw new Error('Item must have a valid id (string or number)');
        }

        // Validate price
        if (typeof item.price !== 'number' || isNaN(item.price) || item.price < 0) {
            throw new Error('Item must have a valid non-negative price');
        }

        // Validate position
        if (typeof item.position !== 'number' || isNaN(item.position)) {
            throw new Error('Item must have a valid numeric position');
        }
    }

    calculateItemSimilarity(itemDatabase) {
        try {
            if (!itemDatabase || !Object.keys(itemDatabase).length) {
                throw new Error('Invalid or empty item database provided');
            }

            Object.values(itemDatabase).forEach(item1 => {
                this.validateItemData(item1);
                const similarities = new Map();
                
                Object.values(itemDatabase).forEach(item2 => {
                    if (item1.id !== item2.id) {
                        this.validateItemData(item2);
                        const similarity = this.calculateSimilarityScore(item1, item2);
                        similarities.set(item2.id, similarity);
                    }
                });
                
                this.itemSimilarity.set(item1.id, similarities);
            });
        } catch (error) {
            console.error('Error in calculateItemSimilarity:', error.message);
            throw error;
        }
    }

    calculateSimilarityScore(item1, item2) {
        try {
            this.validateItemData(item1);
            this.validateItemData(item2);

            // Prevent division by zero in price calculation
            const maxPrice = Math.max(item1.price, item2.price);
            if (maxPrice === 0) {
                throw new Error('Cannot calculate similarity for items with zero price');
            }

            // Calculate similarity based on price range with safety checks
            const priceDiff = Math.abs(item1.price - item2.price) / maxPrice;
            const priceScore = Math.max(0, Math.min(1, 1 - priceDiff));

            // Calculate similarity based on position with boundary protection
            const maxPositionDiff = 100; // Maximum position difference to consider
            const positionDiff = Math.min(Math.abs(item1.position - item2.position), maxPositionDiff) / maxPositionDiff;
            const positionScore = Math.max(0, Math.min(1, 1 - positionDiff));

            // Combine scores with weights (ensuring weights sum to 1)
            const weightedScore = (priceScore * 0.7) + (positionScore * 0.3);
            return Math.max(0, Math.min(1, weightedScore)); // Ensure final score is between 0 and 1
        } catch (error) {
            console.error('Error in calculateSimilarityScore:', error.message);
            throw error;
        }
    }

    getPersonalizedRecommendations(userId, currentItemId, limit = 5) {
        try {
            this.validateInput(userId, currentItemId);
            
            // Validate limit
            if (!Number.isInteger(limit) || limit < 1) {
                throw new Error('Limit must be a positive integer');
            }

            const userPrefs = this.userPreferences.get(userId);
            const similarities = this.itemSimilarity.get(currentItemId);
            
            if (!similarities || similarities.size === 0) {
                console.warn(`No similarity data found for item ${currentItemId}`);
                return [];
            }

            // Combine similarity scores with user preferences
            const scores = new Map();
            const maxPreferenceScore = userPrefs ? Math.max(...Array.from(userPrefs.values())) : 1;
            
            similarities.forEach((similarity, itemId) => {
                // Normalize similarity score (0 to 1)
                let normalizedSimilarity = Math.max(0, Math.min(1, similarity));
                
                // Calculate weighted score
                let score = normalizedSimilarity;
                if (userPrefs && userPrefs.has(itemId)) {
                    const preferenceScore = userPrefs.get(itemId) / maxPreferenceScore; // Normalize preference score
                    score = (normalizedSimilarity * 0.6) + (preferenceScore * 0.4); // Weight between similarity and preference
                }
                
                scores.set(itemId, score);
            });

            // Sort by score and return top recommendations
            return Array.from(scores.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, limit)
                .map(entry => entry[0]);
        } catch (error) {
            console.error('Error in getPersonalizedRecommendations:', error.message);
            throw error;
        }
    }

    getTrendingItems(timeWindow = 24 * 60 * 60 * 1000) {
        try {
            if (timeWindow <= 0) throw new Error('Time window must be positive');
            
            const now = Date.now();
            const itemScores = new Map();

            // Analyze purchase history
            this.purchaseHistory.forEach(purchases => {
                if (!Array.isArray(purchases)) return;
                
                purchases
                    .filter(p => p && p.timestamp && (now - p.timestamp) <= timeWindow)
                    .forEach(purchase => {
                        if (!purchase.itemId) return;
                        const currentScore = itemScores.get(purchase.itemId) || 0;
                        itemScores.set(purchase.itemId, currentScore + 2);
                    });
            });

            // Analyze view history
            this.viewHistory.forEach(views => {
                if (!Array.isArray(views)) return;
                
                views
                    .filter(v => v && v.timestamp && (now - v.timestamp) <= timeWindow)
                    .forEach(view => {
                        if (!view.itemId) return;
                        const currentScore = itemScores.get(view.itemId) || 0;
                        itemScores.set(view.itemId, currentScore + 1);
                    });
            });

            return Array.from(itemScores.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10)
                .map(entry => entry[0]);
        } catch (error) {
            console.error('Error in getTrendingItems:', error.message);
            throw error;
        }
    }

    generatePersonalizedBundles(userId, limit = 3) {
        try {
            this.validateInput(userId);
            if (limit < 1) throw new Error('Limit must be a positive number');

            const userPrefs = this.userPreferences.get(userId);
            if (!userPrefs || userPrefs.size === 0) return this.generateDefaultBundles();

            const bundles = [];
            const topPreferences = Array.from(userPrefs.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3);

            topPreferences.forEach(([itemId, score]) => {
                const recommendations = this.getPersonalizedRecommendations(userId, itemId, 3);
                if (recommendations.length > 0) {
                    bundles.push([itemId, ...recommendations]);
                }
            });

            return bundles.slice(0, limit);
        } catch (error) {
            console.error('Error in generatePersonalizedBundles:', error.message);
            throw error;
        }
    }

    generateDefaultBundles() {
        try {
            const trendingItems = this.getTrendingItems();
            if (!trendingItems.length) return [];

            const bundles = [];
            for (let i = 0; i < trendingItems.length - 2; i += 3) {
                const bundle = trendingItems.slice(i, i + 3);
                if (bundle.length === 3) bundles.push(bundle);
            }

            return bundles;
        } catch (error) {
            console.error('Error in generateDefaultBundles:', error.message);
            throw error;
        }
    }
}

export default RecommendationEngine;