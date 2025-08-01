class InventoryManager {
    constructor() {
        this.inventory = new Map();
        this.priceMultipliers = new Map();
        this.demandTracking = new Map();
        this.salesHistory = new Map();
        this.lastUpdate = Date.now();
    }

    initializeInventory(itemDatabase) {
        Object.values(itemDatabase).forEach(item => {
            this.inventory.set(item.id, Math.floor(Math.random() * 50) + 1);
            this.demandTracking.set(item.id, 0);
            this.salesHistory.set(item.id, []);
        });
    }

    updateDemand(itemId) {
        const currentDemand = this.demandTracking.get(itemId) || 0;
        this.demandTracking.set(itemId, currentDemand + 1);
        this.updatePricing(itemId);
    }

    recordSale(itemId, quantity, price) {
        const sales = this.salesHistory.get(itemId) || [];
        sales.push({
            timestamp: Date.now(),
            quantity,
            price
        });
        this.salesHistory.set(itemId, sales);

        // Update inventory
        const currentStock = this.inventory.get(itemId);
        if (currentStock) {
            this.inventory.set(itemId, Math.max(0, currentStock - quantity));
        }
    }

    calculateDynamicPrice(item) {
        const basePrice = item.price;
        const stock = this.inventory.get(item.id) || 0;
        const demand = this.demandTracking.get(item.id) || 0;
        
        // Calculate time-based factors
        const hourOfDay = new Date().getHours();
        const timeMultiplier = this.calculateTimeMultiplier(hourOfDay);
        
        // Calculate stock-based factors
        const stockMultiplier = Math.max(0.8, Math.min(1.2, 1 + (50 - stock) / 100));
        
        // Calculate demand-based factors
        const demandMultiplier = Math.max(0.9, Math.min(1.3, 1 + (demand / 100)));
        
        // Combine all factors
        const finalMultiplier = timeMultiplier * stockMultiplier * demandMultiplier;
        this.priceMultipliers.set(item.id, finalMultiplier);
        
        return (basePrice * finalMultiplier).toFixed(2);
    }

    calculateTimeMultiplier(hour) {
        // Peak hours: 9-11 AM and 6-8 PM
        if ((hour >= 9 && hour <= 11) || (hour >= 18 && hour <= 20)) {
            return 1.1;
        }
        // Off-peak hours: 11 PM - 6 AM
        if (hour >= 23 || hour <= 6) {
            return 0.9;
        }
        return 1.0;
    }

    getInventoryStatus(itemId) {
        const stock = this.inventory.get(itemId);
        if (stock === undefined) return 'Unknown';
        if (stock === 0) return 'Out of Stock';
        if (stock < 5) return 'Low Stock';
        if (stock < 15) return 'Limited Stock';
        return 'In Stock';
    }

    getPopularityScore(itemId) {
        const sales = this.salesHistory.get(itemId) || [];
        const recentSales = sales.filter(sale => 
            (Date.now() - sale.timestamp) < (24 * 60 * 60 * 1000) // Last 24 hours
        );
        return recentSales.reduce((total, sale) => total + sale.quantity, 0);
    }

    generateRecommendations(itemId) {
        const allItems = Array.from(this.inventory.keys());
        return allItems
            .filter(id => id !== itemId)
            .sort((a, b) => 
                this.getPopularityScore(b) - this.getPopularityScore(a)
            )
            .slice(0, 3);
    }
}

export default InventoryManager;