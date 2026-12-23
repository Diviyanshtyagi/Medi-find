import mongoose from 'mongoose';

const medicineSchema = new mongoose.Schema(
  {
    id: { type: String },
    name: { type: String, required: true, trim: true },
    dosage: { type: String, required: true, trim: true },
    timing: {
      morning: { type: Boolean, default: false },
      afternoon: { type: Boolean, default: false },
      night: { type: Boolean, default: false },
    },
    meal: { type: String, default: 'After Food' },
    duration: { type: String, default: '5 days' },
  },
  { _id: false }
);

const prescriptionSchema = new mongoose.Schema(
  {
    diagnosis: { type: String, required: true, trim: true },
    medicines: { type: [medicineSchema], default: [] },
    notes: { type: String, default: '' },
    followUpDate: { type: String, default: '' },
    prescribedAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    amount: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
    method: {
      type: String,
      enum: ['online', 'pay-at-clinic'],
      default: 'pay-at-clinic',
    },
    status: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    razorpaySignature: { type: String, default: '' },
    utrNumber: { type: String, default: '' },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    patientName: {
      type: String,
      required: true,
      trim: true,
    },
    patientPhone: {
      type: String,
      default: '',
      trim: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    doctorName: {
      type: String,
      required: true,
      trim: true,
    },
    specialty: {
      type: String,
      default: '',
      trim: true,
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
    fee: {
      type: Number,
      default: 0,
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    startTime: {
      type: String, // HH:MM
      required: true,
    },
    endTime: {
      type: String, // HH:MM
      required: true,
    },
    duration: {
      type: Number,
      default: 30,
    },
    symptomNote: {
      type: String,
      default: 'General consultation',
      trim: true,
    },
    status: {
      type: String,
      enum: ['upcoming', 'completed', 'cancelled'],
      default: 'upcoming',
    },
    cancelledBy: {
      type: String,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    isWalkIn: {
      type: Boolean,
      default: false,
    },
    tokenNumber: {
      type: String,
      default: null,
    },
    queueStatus: {
      type: String,
      enum: ['waiting', 'checked-in', 'in-consultation', 'skipped', 'completed', 'no-show', null],
      default: null,
    },
    queueOrder: {
      type: Number,
      default: 0,
    },
    prescription: {
      type: prescriptionSchema,
      default: null,
    },
    review: {
      type: new mongoose.Schema(
        {
          rating: { type: Number, min: 1, max: 5, required: true },
          comment: { type: String, default: '', trim: true },
          ratedAt: { type: Date, default: Date.now },
        },
        { _id: false }
      ),
      default: null,
    },
    payment: {
      type: paymentSchema,
      default: () => ({
        amount: 0,
        currency: 'INR',
        method: 'pay-at-clinic',
        status: 'pending',
      }),
    },
  },
  {
    timestamps: true,
  }
);

appointmentSchema.index({ doctorId: 1, date: 1 });
appointmentSchema.index({ patientId: 1, date: 1 });

const Appointment = mongoose.model('Appointment', appointmentSchema);
export default Appointment;
