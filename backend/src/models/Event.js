const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      enum: ['Concert', 'Conference', 'Sports', 'Theatre', 'Other'],
    },
    dateTime: {
      type: Date,
      required: true,
      index: true,
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (price) => Number.isFinite(price) && Number(price.toFixed(2)) === price,
        message: 'Ticket price must be finite and have at most two decimal places.',
      },
    },
    availableSeats: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Available seats must be a whole number.',
      },
    },
  },
  { timestamps: true },
);

module.exports = mongoose.models.Event || mongoose.model('Event', eventSchema);
