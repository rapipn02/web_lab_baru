// Simple in-memory cache without external dependencies
const cacheStore = new Map();

class CacheHelper {
    /**
     * Get data from cache or fetch it using the provided fetchFunction.
     * @param {string} key - The cache key
     * @param {number} ttlSeconds - Time to live in seconds
     * @param {Function} fetchFunction - Async function to fetch data if not in cache
     * @returns {Promise<any>}
     */
    static async getOrFetch(key, ttlSeconds, fetchFunction) {
        const now = Date.now();
        const cachedItem = cacheStore.get(key);
        
        if (cachedItem && cachedItem.expiry > now) {
            console.log(`[CACHE HIT] Returning cached data for key: ${key}`);
            return cachedItem.data;
        }

        console.log(`[CACHE MISS] Fetching fresh data for key: ${key}`);
        const freshData = await fetchFunction();
        
        // Only cache if the data is valid
        if (freshData !== undefined && freshData !== null) {
            cacheStore.set(key, {
                data: freshData,
                expiry: now + (ttlSeconds * 1000)
            });
        }
        
        return freshData;
    }

    /**
     * Manually invalidate a cache key
     * @param {string} key 
     */
    static invalidate(key) {
        console.log(`[CACHE INVALIDATE] Clearing cache for key: ${key}`);
        cacheStore.delete(key);
    }
    
    /**
     * Clear all cache
     */
    static clearAll() {
        console.log(`[CACHE CLEAR] Clearing all cache`);
        cacheStore.clear();
    }
}

module.exports = CacheHelper;
