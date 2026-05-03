export const CATEGORIES = ['Tops', 'Bottoms', 'Dresses', 'Outerwear', 'Shoes', 'Accessories', 'Bags'] as const;
export type Category = typeof CATEGORIES[number];

export const SUB_CATEGORIES: Record<string, string[]> = {
  Tops:        ['T-Shirt', 'Blouse', 'Sweater', 'Tank Top', 'Shirt', 'Hoodie', 'Cardigan'],
  Bottoms:     ['Jeans', 'Trousers', 'Skirt', 'Shorts', 'Leggings', 'Joggers'],
  Dresses:     ['Maxi', 'Mini', 'Midi', 'Cocktail', 'Evening', 'Casual'],
  Outerwear:   ['Jacket', 'Coat', 'Blazer', 'Vest', 'Parka', 'Trench'],
  Shoes:       ['Sneakers', 'Heels', 'Flats', 'Boots', 'Sandals', 'Loafers'],
  Accessories: ['Jewelry', 'Scarf', 'Hat', 'Belt', 'Sunglasses', 'Watch'],
  Bags:        ['Handbag', 'Backpack', 'Tote', 'Clutch', 'Crossbody', 'Shoulder Bag'],
};

export const COLORS: { name: string; value: string }[] = [
  { name: 'Black',    value: '#000000' },
  { name: 'White',    value: '#FFFFFF' },
  { name: 'Gray',     value: '#9CA3AF' },
  { name: 'Beige',    value: '#D4C5B9' },
  { name: 'Brown',    value: '#92705A' },
  { name: 'Pink',     value: '#f8c0c8' },
  { name: 'Red',      value: '#EF4444' },
  { name: 'Orange',   value: '#F97316' },
  { name: 'Yellow',   value: '#FBBF24' },
  { name: 'Green',    value: '#10B981' },
  { name: 'Blue',     value: '#3B82F6' },
  { name: 'Navy',     value: '#1E3A8A' },
  { name: 'Purple',   value: '#A855F7' },
  { name: 'Lavender', value: '#C4B5FD' },
];

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;

export const OCCASIONS = [
  'Work/Office', 'Casual', 'Date Night', 'Party', 'Formal',
  'Workout', 'Beach/Pool', 'Travel', 'Weekend', 'Brunch', 'Evening Out', 'Outdoor',
] as const;

export const OUTFIT_OCCASIONS = ['Casual', 'Formal', 'Party', 'Date Night', 'Workout'] as const;

export type GarmentCategory = 'Tops' | 'Bottoms' | 'Dresses' | 'Shoes' | 'Bags' | 'Accessories';

export interface GarmentItem {
  id: number;
  name: string;
  category: GarmentCategory;
  image: string;
}

export const GARMENTS: GarmentItem[] = [
  { id: 1,  category: 'Tops',        name: 'White Linen Blouse',  image: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400' },
  { id: 2,  category: 'Tops',        name: 'Cozy Knit Sweater',   image: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=400' },
  { id: 3,  category: 'Tops',        name: 'Leather Jacket',      image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400' },
  { id: 4,  category: 'Tops',        name: 'Floral Crop Top',     image: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=400' },
  { id: 5,  category: 'Tops',        name: 'Classic Blazer',      image: 'https://images.unsplash.com/photo-1591085686350-798c0f9faa7f?w=400' },
  { id: 6,  category: 'Tops',        name: 'Striped Shirt',       image: 'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=400' },
  { id: 7,  category: 'Bottoms',     name: 'Blue Denim Jeans',    image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400' },
  { id: 8,  category: 'Bottoms',     name: 'Flowy Mini Skirt',    image: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=400' },
  { id: 9,  category: 'Bottoms',     name: 'Wide-Leg Trousers',   image: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400' },
  { id: 10, category: 'Bottoms',     name: 'Pleated Midi Skirt',  image: 'https://images.unsplash.com/photo-1577900232427-18219b9166a0?w=400' },
  { id: 11, category: 'Bottoms',     name: 'Cargo Pants',         image: 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=400' },
  { id: 12, category: 'Dresses',     name: 'Floral Sundress',     image: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=400' },
  { id: 13, category: 'Dresses',     name: 'Little Black Dress',  image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400' },
  { id: 14, category: 'Dresses',     name: 'Wrap Maxi Dress',     image: 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=400' },
  { id: 15, category: 'Dresses',     name: 'Slip Dress',          image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=400' },
  { id: 16, category: 'Shoes',       name: 'White Sneakers',      image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400' },
  { id: 17, category: 'Shoes',       name: 'Strappy Heels',       image: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400' },
  { id: 18, category: 'Shoes',       name: 'Ankle Boots',         image: 'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?w=400' },
  { id: 19, category: 'Shoes',       name: 'Loafers',             image: 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=400' },
  { id: 20, category: 'Bags',        name: 'Pink Mini Bag',       image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400' },
  { id: 21, category: 'Bags',        name: 'Leather Tote',        image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400' },
  { id: 22, category: 'Bags',        name: 'Crossbody Bag',       image: 'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=400' },
  { id: 23, category: 'Accessories', name: 'Pearl Necklace',      image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=400' },
  { id: 24, category: 'Accessories', name: 'Silk Scarf',          image: 'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=400' },
  { id: 25, category: 'Accessories', name: 'Sunglasses',          image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400' },
];

export interface GarmentSlot {
  top?:    string;
  bottom?: string;
  full?:   string;
  shoes?:  string;
  bag?:    string;
  acc?:    string;
}

export interface Outfit {
  id: number;
  name: string;
  description: string;
  category: string;
  slots: GarmentSlot;
}

export const OUTFITS: Outfit[] = [
  {
    id: 1, name: 'Cool & Casual', category: 'Casual',
    description: 'White Linen Blouse · Blue Denim Jeans · White Sneakers',
    slots: {
      top:    'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400',
      bottom: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400',
      shoes:  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400',
    },
  },
  {
    id: 2, name: 'Party Ready', category: 'Party',
    description: 'Floral Crop Top · Flowy Mini Skirt · Strappy Heels · Pink Mini Bag',
    slots: {
      top:    'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=400',
      bottom: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=400',
      shoes:  'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400',
      bag:    'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400',
    },
  },
  {
    id: 3, name: 'Office Chic', category: 'Formal',
    description: 'Classic Blazer · Wide-Leg Trousers · Loafers · Leather Tote',
    slots: {
      top:    'https://images.unsplash.com/photo-1591085686350-798c0f9faa7f?w=400',
      bottom: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400',
      shoes:  'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=400',
      bag:    'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400',
    },
  },
  {
    id: 4, name: 'Street Style', category: 'Casual',
    description: 'Striped Shirt · Cargo Pants · White Sneakers · Crossbody Bag',
    slots: {
      top:    'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=400',
      bottom: 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=400',
      shoes:  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400',
      bag:    'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=400',
    },
  },
  {
    id: 5, name: 'Summer Vibes', category: 'Casual',
    description: 'Floral Sundress · Sandals · Pearl Necklace',
    slots: {
      full:  'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=400',
      shoes: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400',
      acc:   'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=400',
    },
  },
  {
    id: 6, name: 'Cozy Layers', category: 'Casual',
    description: 'Cozy Knit Sweater · Pleated Midi Skirt · Ankle Boots',
    slots: {
      top:    'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=400',
      bottom: 'https://images.unsplash.com/photo-1577900232427-18219b9166a0?w=400',
      shoes:  'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?w=400',
    },
  },
  {
    id: 7, name: 'Date Night', category: 'Party',
    description: 'Little Black Dress · Strappy Heels · Crossbody Bag · Silk Scarf',
    slots: {
      full:  'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400',
      shoes: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400',
      bag:   'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=400',
      acc:   'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=400',
    },
  },
  {
    id: 8, name: 'Smart Casual', category: 'Formal',
    description: 'White Linen Blouse · Wide-Leg Trousers · Loafers · Leather Tote',
    slots: {
      top:    'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400',
      bottom: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400',
      shoes:  'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=400',
      bag:    'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400',
    },
  },
  {
    id: 9, name: 'Bohemian Dream', category: 'Casual',
    description: 'Wrap Maxi Dress · Sandals · Silk Scarf',
    slots: {
      full:  'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=400',
      shoes: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400',
      acc:   'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=400',
    },
  },
  {
    id: 10, name: 'Power Look', category: 'Formal',
    description: 'Leather Jacket · Blue Denim Jeans · Ankle Boots · Sunglasses',
    slots: {
      top:    'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400',
      bottom: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400',
      shoes:  'https://images.unsplash.com/photo-1512374382149-233c42b6a83b?w=400',
      acc:    'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400',
    },
  },
];
