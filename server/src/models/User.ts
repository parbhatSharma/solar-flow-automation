import { Schema, model, type InferSchemaType } from 'mongoose';
import bcrypt from 'bcryptjs';
const userSchema = new Schema({ name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 }, email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true }, phone: { type: String, trim: true }, passwordHash: { type: String, required: true, select: false }, companyId: { type: Schema.Types.ObjectId, ref: 'Company' }, role: { type: String, enum: ['superadmin', 'member', 'owner', 'admin', 'sales'], default: 'member' }, resetTokenHash: { type: String, select: false }, resetTokenExpiresAt: { type: Date, select: false } }, { timestamps: true, versionKey: false });
userSchema.methods.verifyPassword = async function (password: string) { return bcrypt.compare(password, this.passwordHash); };
export type UserDocument = InferSchemaType<typeof userSchema>;
export const UserModel = model('User', userSchema);
export const hashPassword = (password: string) => bcrypt.hash(password, 12);
