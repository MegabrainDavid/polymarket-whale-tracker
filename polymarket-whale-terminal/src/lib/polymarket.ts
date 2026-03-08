export async function getMarketMetadata(assetId: string) {
  try {
    // The Gamma API provides the 'title' and 'question' for a specific token ID
    const response = await fetch(`https://gamma-api.polymarket.com/markets?asset_id=${assetId}`);
    const data = await response.json();
    
    if (data && data.length > 0) {
      return {
        title: data[0].question,
        image: data[0].image,
        group: data[0].group_active // Useful to see if it's part of a bigger event
      };
    }
  } catch (error) {
    console.error("Failed to fetch market info:", error);
  }
  return { title: "Unknown Market", image: "" };
}

// src/lib/polymarket.ts

export async function getGeopoliticalAssets() {
  try {
    // Call your local proxy instead of the external API
    const response = await fetch('/api/assets');
    return await response.json();
  } catch (error) {
    console.error("Error fetching proxy assets:", error);
    return [];
  }
}

// src/lib/polymarket.ts
export async function searchTargetMarkets(query: string) {
  try {
    // Calling your local proxy bypasses the browser CORS error
    const res = await fetch(`/api/assets?q=${query}`);
    return await res.json();
  } catch (error) {
    console.error("Search failed:", error);
    return [];
  }
}