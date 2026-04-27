const mongoose = require('mongoose');

const propertySchema = new mongoose.Schema({
  title: { type: String, required: true },
  price: { type: String, required: true },
  purpose: { type: String, required: true },
  propertyType: { type: String, required: true },
  city: { type: String, required: true },
  areaSociety: { type: String, required: true },
  description: { type: String, required: true },
  beds: { type: String },
  baths: { type: String },
  sqft: { type: String },
  size: { type: String },
  sizeUnit: { type: String },
  priceType: { type: String },
  amenities: [{ type: String }],
  phoneNumber: { type: String, required: true },
  whatsappNumber: { type: String },
  propertyCondition: { type: String },
  propertyAge: { type: String },
  featureTags: [{ type: String }],
  image: { type: String },
  images: [String],
  postedBy: { type: String, required: true },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: (doc, ret) => {
      delete ret._id;
      delete ret.__v;
      
      // The frontend might also expect the `owner` in the payload as a string
      if (ret.owner && ret.owner instanceof mongoose.Types.ObjectId) {
        ret.owner = ret.owner.toString();
      }
      
      if (ret.userId && ret.userId instanceof mongoose.Types.ObjectId) {
        ret.userId = ret.userId.toString();
      }
    }
  },
  toObject: { virtuals: true }
});

// Indexes for common filter fields to boost query performance
propertySchema.index({ city: 1 });
propertySchema.index({ purpose: 1 });
propertySchema.index({ propertyType: 1 });
propertySchema.index({ createdAt: -1 });

const Property = mongoose.model('Property', propertySchema);
module.exports = Property;
