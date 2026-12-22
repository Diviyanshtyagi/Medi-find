import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'medifind_dev_jwt_secret_fallback';
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      doctorId: user.doctorId ? user.doctorId.toString() : null,
      clinicName: user.clinicName || '',
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

/**
 * Verifies the Bearer JWT and attaches the authenticated user onto req.user.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

    if (!token) {
      return res.status(401).json({ error: 'Authentication token required.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ error: 'Authenticated user not found.' });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      doctorId: user.doctorId ? user.doctorId.toString() : null,
      clinicName: user.clinicName || '',
      hospitalAddress: user.hospitalAddress || '',
      location: user.location || { address: '', coordinates: { lat: null, lng: null } },
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

/**
 * Restricts route access to one or more allowed roles ('patient', 'doctor', 'hospital').
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Requires role: ${allowedRoles.join(' or ')}.`,
      });
    }
    next();
  };
}

export const requireRole = authorize;
