/**
 * Role-Based Access Control (RBAC) Middleware
 * Manages permissions for payment operations
 */

/**
 * Role definitions and permissions
 */
const ROLES = {
  ADMIN: 'admin',
  FINANCE: 'finance',
  SUPPORT: 'support',
  USER: 'user'
};

const PERMISSIONS = {
  // Admin permissions
  'admin:view': [ROLES.ADMIN, ROLES.FINANCE],
  'admin:manage': [ROLES.ADMIN],
  
  // Transaction permissions
  'transactions:view': [ROLES.ADMIN, ROLES.FINANCE, ROLES.SUPPORT],
  'transactions:create': [ROLES.ADMIN, ROLES.FINANCE],
  'transactions:refund': [ROLES.ADMIN, ROLES.FINANCE],
  
  // Invoice permissions
  'invoices:view': [ROLES.ADMIN, ROLES.FINANCE, ROLES.SUPPORT],
  'invoices:create': [ROLES.ADMIN, ROLES.FINANCE],
  'invoices:update': [ROLES.ADMIN, ROLES.FINANCE],
  'invoices:delete': [ROLES.ADMIN],
  
  // Customer permissions
  'customers:view': [ROLES.ADMIN, ROLES.FINANCE, ROLES.SUPPORT],
  'customers:manage': [ROLES.ADMIN, ROLES.FINANCE],
  
  // Reconciliation permissions
  'reconciliation:view': [ROLES.ADMIN, ROLES.FINANCE],
  'reconciliation:match': [ROLES.ADMIN, ROLES.FINANCE],
  
  // Analytics permissions
  'analytics:view': [ROLES.ADMIN, ROLES.FINANCE],
  
  // Webhook permissions
  'webhooks:receive': ['*'] // Public endpoint with signature verification
};

/**
 * Get user role from request
 * In production, this would come from JWT token or session
 */
function getUserRole(req) {
  // Check if user has role in JWT payload
  if (req.user && req.user.role) {
    return req.user.role;
  }
  
  // Check custom header (for testing)
  if (req.headers['x-user-role']) {
    return req.headers['x-user-role'];
  }
  
  // Default to user role
  return ROLES.USER;
}

/**
 * Check if user has permission
 */
function hasPermission(userRole, permission) {
  const allowedRoles = PERMISSIONS[permission];
  
  if (!allowedRoles) {
    return false;
  }
  
  // Check for wildcard permission
  if (allowedRoles.includes('*')) {
    return true;
  }
  
  return allowedRoles.includes(userRole);
}

/**
 * Middleware to require specific permission
 */
function requirePermission(permission) {
  return (req, res, next) => {
    const userRole = getUserRole(req);
    
    if (!hasPermission(userRole, permission)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: `Permission '${permission}' required. Your role: ${userRole}`,
        requiredPermission: permission
      });
    }
    
    // Attach role to request for logging
    req.userRole = userRole;
    next();
  };
}

/**
 * Middleware to require specific role
 */
function requireRole(...roles) {
  return (req, res, next) => {
    const userRole = getUserRole(req);
    
    if (!roles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: `One of these roles required: ${roles.join(', ')}. Your role: ${userRole}`,
        requiredRoles: roles
      });
    }
    
    req.userRole = userRole;
    next();
  };
}

/**
 * Middleware to check if user is admin
 */
function requireAdmin(req, res, next) {
  return requireRole(ROLES.ADMIN)(req, res, next);
}

/**
 * Middleware to check if user is finance or admin
 */
function requireFinance(req, res, next) {
  return requireRole(ROLES.ADMIN, ROLES.FINANCE)(req, res, next);
}

/**
 * Get all permissions for a role
 */
function getRolePermissions(role) {
  const permissions = [];
  
  for (const [permission, allowedRoles] of Object.entries(PERMISSIONS)) {
    if (allowedRoles.includes('*') || allowedRoles.includes(role)) {
      permissions.push(permission);
    }
  }
  
  return permissions;
}

module.exports = {
  ROLES,
  PERMISSIONS,
  getUserRole,
  hasPermission,
  requirePermission,
  requireRole,
  requireAdmin,
  requireFinance,
  getRolePermissions
};
