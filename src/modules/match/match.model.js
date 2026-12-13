import mongoose, { Schema } from "mongoose";
import { AvailableMatchStatuses, MatchStatusEnum } from "../../utils/constants.js";

const skillSplitSchema = new Schema(
  {
    matched: { type: [String], default: [] },
    missing: { type: [String], default: [] },
  },
  { _id: false },
);

const matchRecommendationSchema = new Schema(
  {
    // One of the missing skills. Checked in code against the computed list.
    skill: { type: String, trim: true, required: true },
    requirement: { type: String, enum: ["mustHave", "niceToHave"], required: true },
    action: { type: String, trim: true, required: true },
    // A verbatim resume line the skill should be added to. Empty when the advice
    // is to add something new rather than extend an existing line.
    anchorText: { type: String, trim: true, default: "" },
    rewrite: { type: String, trim: true, default: "" },
  },
  { _id: false },
);

const matchSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    resume: {
      type: Schema.Types.ObjectId,
      ref: "Resume",
      required: true,
      index: true,
    },
    jobDescription: {
      type: Schema.Types.ObjectId,
      ref: "JobDescription",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: AvailableMatchStatuses,
      default: MatchStatusEnum.PROCESSING,
      index: true,
    },
    matchScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    matchedSkills: {
      type: [String],
      default: [],
    },
    missingSkills: {
      type: [String],
      default: [],
    },
    requirementBreakdown: {
      type: new Schema(
        {
          mustHave: { type: skillSplitSchema, default: () => ({}) },
          niceToHave: { type: skillSplitSchema, default: () => ({}) },
        },
        { _id: false },
      ),
      default: null,
    },
    recommendationDetails: {
      type: [matchRecommendationSchema],
      default: [],
    },
    // Flat copy of recommendationDetails[].action for existing clients.
    recommendations: {
      type: [String],
      default: [],
    },
    aiModel: {
      type: String,
      trim: true,
      default: "",
    },
    errorMessage: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  },
);

matchSchema.index({ user: 1, createdAt: -1 });
matchSchema.index({ resume: 1, createdAt: -1 });
matchSchema.index({ jobDescription: 1, createdAt: -1 });

export const Match = mongoose.model("Match", matchSchema);
