import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { resolveMediaUrl } from '../api/client';

export default function Navbar() {
  const { organization, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark sticky-top shadow-sm no-print">
      <div className="container">
        <Link className="navbar-brand fw-bold d-flex align-items-center gap-2" to={organization ? '/dashboard' : '/'}>
          <i className="bi bi-calendar2-event text-primary fs-4"></i>
          <span>EventHub</span>
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNavbar"
          aria-controls="mainNavbar"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className="collapse navbar-collapse" id="mainNavbar">
          <ul className="navbar-nav ms-auto align-items-lg-center gap-2 mt-2 mt-lg-0">
            {organization ? (
              <>
                <li className="nav-item">
                  <Link className="nav-link" to="/dashboard">
                    <i className="bi bi-speedometer2 me-1"></i> Dashboard
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className="btn btn-primary btn-sm px-3" to="/events/new">
                    <i className="bi bi-plus-lg me-1"></i> Create Event
                  </Link>
                </li>
                <li className="nav-item d-flex align-items-center gap-2 ms-lg-3 text-light">
                  {organization.logoUrl ? (
                    <img
                      src={resolveMediaUrl(organization.logoUrl)}
                      alt={organization.name}
                      className="rounded-circle"
                      style={{ width: 30, height: 30, objectFit: 'cover' }}
                    />
                  ) : (
                    <span className="badge bg-secondary rounded-circle p-2">
                      {organization.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="small fw-semibold">{organization.name}</span>
                </li>
                <li className="nav-item">
                  <button type="button" className="btn btn-outline-light btn-sm ms-lg-2" onClick={handleLogout}>
                    Logout
                  </button>
                </li>
              </>
            ) : (
              <>
                <li className="nav-item">
                  <Link className="nav-link" to="/admin/login">
                    Admin
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className="nav-link" to="/login">
                    Organization Login
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className="btn btn-primary btn-sm px-3" to="/signup">
                    Register Organization
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
}
