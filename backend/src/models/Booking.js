const mongoose = require('mongoose');

function decimalWithTwoPlaces(value) {
  if (value === undefined || value === null) return false;

  const text = value.toString();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return false;

  return Number.isFinite(Number(text)) && Number(text) >= 0;
}

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    tickets: {
      type: Number,
      required: true,
      set: (value) => {
        if (typeof value !== 'number') {
          throw new mongoose.Error.CastError('Number', value, 'tickets');
        }
        return value;
      },
      validate: {
        validator: Number.isInteger,
        message: 'Tickets must be a positive whole number.',
      },
      min: 1,
    },
    unitPrice: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      validate: {
        validator: decimalWithTwoPlaces,
        message: 'Unit price must be a nonnegative amount with at most two decimal places.',
      },
    },
    totalPrice: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      validate: {
        validator: (value) => decimalWithTwoPlaces(value) && Number(value.toString()) > 0,
        message: 'Total price must be a positive amount with at most two decimal places.',
      },
    },
    bookedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled'],
      default: 'confirmed',
      required: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
      required: false,
    },
  },
  { timestamps: true },
);

bookingSchema.index({ userId: 1, bookedAt: -1 });

module.exports = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
