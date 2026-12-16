const SUPABASE_URL = 'https://hxilxraraguokekpglkv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_NUhSTK3wRybCSLuHtrAIEg_4hYwArBy';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

window.sb = null;
if (
  typeof supabase !== 'undefined' &&
  SUPABASE_URL.startsWith('https://') &&
  !SUPABASE_URL.includes('YOUR_SUPABASE') &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE')
) {
  window.sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

window.loadProductsFromDB = async () => {
  if (!window.sb) return;
  try {
    const { data, error } = await window.sb
      .from('products')
      .select('*')
      .order('created_at', { ascending: true });
    if (error || !data || !data.length) return;

    const mapped = data.map(row => {
      const localMatch = PRODUCTS.find(p => p.id === row.id);
      return {
        id: row.id,
        name: row.name,
        cat: row.cat,
        catName: row.cat_name,
        brand: row.brand,
        code: row.code || '10000',
        price: Number(row.price),
        oldPrice: row.old_price ? Number(row.old_price) : null,
        badge: row.badge || '',
        rating: Number(row.rating || 4.8),
        inStock: row.in_stock !== false,
        imgs: Array.isArray(row.imgs) && row.imgs.length ? row.imgs : ['https://images.pexels.com/photos/29817952/pexels-photo-29817952.jpeg?auto=compress&cs=tinysrgb&w=600'],
        specs: row.specs && typeof row.specs === 'object' ? row.specs : {},
        desc: row.description || '',
        reviews: localMatch ? localMatch.reviews : []
      };
    });

    PRODUCTS.length = 0;
    mapped.forEach(item => PRODUCTS.push(item));
  } catch (err) {
    console.warn('Supabase fallback to local products:', err);
  }
};
