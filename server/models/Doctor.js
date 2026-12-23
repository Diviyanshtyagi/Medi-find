import mongoose from 'mongoose';

const availabilityDateSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    slots: { type: [String], default: [] },
  },
  { _id: false }
);

const doctorSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    specialty: {
      type: String,
      required: true,
      trim: true,
    },
    qualifications: {
      type: String,
      default: 'MD',
      trim: true,
    },
    experience: {
      type: Number,
      default: 5,
    },
    bio: {
      type: String,
      default: '',
    },
    avatar: {
      type: String,
      default: '',
    },
    avatarBg: {
      type: String,
      default: 'from-teal-500 to-sky-600',
    },
    initials: {
      type: String,
      default: 'MD',
    },
    clinicName: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    coordinates: {
      lat: { type: Number, default: -33.8688 },
      lng: { type: Number, default: 151.2093 },
    },
    consultationFee: {
      type: Number,
      required: true,
      default: 85,
    },
    upiId: {
      type: String,
      default: 'medifind.clinic@okaxis',
      trim: true,
    },
    rating: {
      type: Number,
      default: 5.0,
    },
    reviewCount: {
      type: Number,
      default: 1,
    },
    baseRating: {
      type: Number,
      default: null,
    },
    baseReviewCount: {
      type: Number,
      default: null,
    },
    treatedSymptoms: {
      type: [String],
      default: ['General Consultation'],
    },
    supportedDurations: {
      type: [Number],
      default: [15, 30, 45, 60],
    },
    status: {
      type: String,
      enum: ['available', 'later', 'off-duty', null],
      default: null,
    },
    queuePaused: {
      type: Boolean,
      default: false,
    },
    weeklySchedule: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        0: [],
        1: ['09:00', '09:30', '10:00', '10:30', '11:00', '14:00', '14:30', '15:00', '15:30'],
        2: ['09:00', '09:30', '10:00', '10:30', '11:00', '14:00', '14:30', '15:00', '15:30'],
        3: ['09:00', '09:30', '10:00', '10:30', '11:00', '14:00', '14:30', '15:00', '15:30'],
        4: ['09:00', '09:30', '10:00', '10:30', '11:00', '14:00', '14:30', '15:00', '15:30'],
        5: ['09:00', '09:30', '10:00', '10:30', '11:00', '14:00', '14:30', '15:00', '15:30'],
        6: ['09:30', '10:00', '10:30'],
      }),
    },
    availability: {
      type: [availabilityDateSchema],
      default: [],
    },
    preBookedToday: {
      type: [String],
      default: [],
    },
    offDutyReason: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

const Doctor = mongoose.model('Doctor', doctorSchema);
export default Doctor;
