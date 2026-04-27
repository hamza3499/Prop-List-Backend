const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const Property = require('../models/Property');
const User = require('../models/User');

const router = express.Router();

// GET /properties - Public route with filtering, searching, and sorting
router.get('/properties', async (req, res) => {
  try {
    const {
      city,
      location,
      purpose,
      type,
      minPrice,
      maxPrice,
      minArea,
      maxArea,
      bedrooms,
      bathrooms,
      beds,        // Add beds
      baths,       // Add baths
      amenities,
      condition,
      furnished,
      search,
      sort,
      ids          // Add ids for specific retrieval
    } = req.query;

    const query = {};

    // --- Filter by specific IDs (for Favorites) ---
    if (ids) {
      const idList = ids.split(',').filter(id => id.length > 0);
      query._id = { $in: idList };
    }
    
    // Normalize beds/baths if sent with different names
    const finalBeds = bedrooms || beds;
    const finalBaths = bathrooms || baths;

    // --- Text filters (case-insensitive) ---
    if (city)     query.city = { $regex: city, $options: 'i' };
    if (location) query.areaSociety = { $regex: location, $options: 'i' };
    if (purpose && purpose.toLowerCase() !== 'both')  query.purpose = { $regex: `^${purpose}$`, $options: 'i' };
    if (type && type.toLowerCase() !== 'all')     query.propertyType = { $regex: `^${type}$`, $options: 'i' };
    if (condition) query.propertyCondition = { $regex: `^${condition}$`, $options: 'i' };
    
    // Support a unified search box that checks title or city/location
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      query.$or = [
        { title: searchRegex },
        { city: searchRegex },
        { areaSociety: searchRegex }
      ];
    }

    // --- Numeric price range (price stored as String, cast to Number) ---
    if (minPrice || maxPrice) {
      query.$expr = query.$expr || {};
      const priceConditions = [];
      if (minPrice) priceConditions.push({ $gte: [{ $toDouble: '$price' }, Number(minPrice)] });
      if (maxPrice) priceConditions.push({ $lte: [{ $toDouble: '$price' }, Number(maxPrice)] });
      // Merge with any existing $expr
      query.$expr = priceConditions.length === 1
        ? priceConditions[0]
        : { $and: priceConditions };
    }

    // --- Numeric area range (size stored as String, cast to Number) ---
    if (minArea || maxArea) {
      const areaConditions = [];
      if (minArea) areaConditions.push({ $gte: [{ $toDouble: '$size' }, Number(minArea)] });
      if (maxArea) areaConditions.push({ $lte: [{ $toDouble: '$size' }, Number(maxArea)] });

      // Combine with any existing price $expr using $and
      if (query.$expr) {
        query.$expr = { $and: [query.$expr, ...areaConditions] };
      } else {
        query.$expr = areaConditions.length === 1 ? areaConditions[0] : { $and: areaConditions };
      }
    }

    // --- Bedrooms / Bathrooms (Exact for num, >= for "X+") ---
    if (finalBeds) {
      let bedsConditions;
      if (finalBeds.toString().includes('+')) {
        const val = Number(finalBeds.replace('+', ''));
        bedsConditions = { $gte: [{ $toDouble: '$beds' }, val] };
      } else {
        bedsConditions = { $eq: [{ $toDouble: '$beds' }, Number(finalBeds)] };
      }

      if (query.$expr) {
        query.$expr = { $and: [query.$expr, bedsConditions] };
      } else {
        query.$expr = bedsConditions;
      }
    }

    if (finalBaths) {
      let bathsConditions;
      if (finalBaths.toString().includes('+')) {
        const val = Number(finalBaths.replace('+', ''));
        bathsConditions = { $gte: [{ $toDouble: '$baths' }, val] };
      } else {
        bathsConditions = { $eq: [{ $toDouble: '$baths' }, Number(finalBaths)] };
      }

      if (query.$expr) {
        query.$expr = { $and: [query.$expr, bathsConditions] };
      } else {
        query.$expr = bathsConditions;
      }
    }

    // --- Amenities (must contain ALL requested amenities) ---
    let finalAmenities = [];
    if (amenities) {
      finalAmenities = finalAmenities.concat(Array.isArray(amenities) ? amenities : amenities.split(',').map(a => a.trim()));
    }
    
    if (furnished === 'true' || furnished === 'yes') {
      // Simulate "furnished" by searching tags/amenities
      finalAmenities.push('Furnished');
    }

    if (finalAmenities.length > 0) {
      query.amenities = { $all: finalAmenities.map(am => new RegExp(am, 'i')) };
    }

    // --- Sorting ---
    let sortOption = { createdAt: -1 }; // default: newest first
    if (sort === 'price_asc')  sortOption = { price: 1 };
    if (sort === 'price_desc') sortOption = { price: -1 };
    if (sort === 'newest')     sortOption = { createdAt: -1 };

    // --- Pagination ---
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 2;
    const skip = (page - 1) * limit;

    const totalProperties = await Property.countDocuments(query);
    const properties = await Property.find(query)
      .populate('owner', 'name email avatar phone')
      .populate('userId', 'name email avatar phone')
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean();

    // Normalise image paths → ensure they start with /uploads/...
    const normalised = properties.map(p => {
      if (!p.owner && p.userId) p.owner = p.userId;
      
      if (p.images && p.images.length > 0) {
        p.images = p.images.map(img =>
          img.startsWith('/') ? img : `/${img.replace(/\\/g, '/')}`
        );
        p.image = p.images[0];
      }
      return p;
    });

    res.status(200).json({ 
      properties: normalised, 
      total: totalProperties,
      page,
      pages: Math.ceil(totalProperties / limit)
    });
  } catch (error) {
    console.error("GET /properties Error:", error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /properties/:id - Fetch single property
router.get('/properties/:id', async (req, res) => {
  try {
    const property = await Property.findById(req.params.id)
      .populate('owner', 'name email avatar phone')
      .populate('userId', 'name email avatar phone')
      .lean();

    if (!property) return res.status(404).json({ error: 'Property not found' });

    // Normalise image paths
    if (!property.owner && property.userId) property.owner = property.userId;
    if (property.images && property.images.length > 0) {
      property.images = property.images.map(img =>
        img.startsWith('/') ? img : `/${img.replace(/\\/g, '/')}`
      );
      property.image = property.images[0];
    }

    res.status(200).json(property);
  } catch (error) {
    console.error("GET /properties/:id Error:", error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Get properties created by logged-in user (Protected Route)
router.get('/my-properties', authMiddleware, async (req, res) => {
  try {
    const properties = await Property.find({ $or: [{ owner: req.user.id }, { userId: req.user.id }] })
      .populate('owner', 'name email avatar phone')
      .populate('userId', 'name email avatar phone')
      .sort({ createdAt: -1 })
      .lean();
    
    // Normalise image paths for Profile/My Properties as well
    const normalised = properties.map(p => {
      if (!p.owner && p.userId) p.owner = p.userId;
      
      if (p.images && p.images.length > 0) {
        p.images = p.images.map(img =>
          img.startsWith('/') ? img : `/${img.replace(/\\/g, '/')}`
        );
        p.image = p.images[0];
      }
      return p;
    });

    res.status(200).json(normalised);
  } catch (error) {
    console.error("GET /my-properties Error:", error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Add a property (Protected Route)
router.post('/properties', authMiddleware, upload.array('images', 6), async (req, res) => {
  try {
    const { 
      title, price, purpose, propertyType, city, areaSociety, 
      description, beds, baths, sqft, size, sizeUnit, priceType, 
      amenities, phoneNumber, whatsappNumber, propertyCondition, 
      propertyAge, featureTags 
    } = req.body;

    if (!title || !price || !purpose || !propertyType || !city || !areaSociety || !description || !phoneNumber) {
      return res.status(400).json({ error: 'Please provide all required fields (title, price, purpose, propertyType, city, areaSociety, description, phoneNumber)' });
    }

    // Check if images are uploaded
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'At least one image is required' });
    }

    if (req.files.length > 6) {
      return res.status(400).json({ error: 'Maximum 6 images allowed' });
    }

    // Map file paths
    const images = req.files.map(file => file.path);

    // --- CHECK VERIFICATION STATUS ---
    const user = await User.findById(req.user.id);
    if (!user || user.verificationStatus !== 'verified') {
      return res.status(403).json({ error: 'You must verify your account before posting a property' });
    }

    await Property.create({
      title,
      price,
      purpose,
      propertyType,
      city,
      areaSociety,
      description,
      beds,
      baths,
      sqft,
      size,
      sizeUnit,
      priceType,
      amenities: Array.isArray(amenities) ? amenities : (amenities ? [amenities] : []),
      phoneNumber,
      whatsappNumber,
      propertyCondition,
      propertyAge,
      featureTags: Array.isArray(featureTags) ? featureTags : (featureTags ? [featureTags] : []),
      image: images[0], // For backward compatibility
      images,
      postedBy: req.user.name,
      owner: req.user.id
    });

    res.status(201).json({ message: 'Property added successfully' });
  } catch (error) {
    console.error("Route Error (POST /properties):", error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});


module.exports = router;
