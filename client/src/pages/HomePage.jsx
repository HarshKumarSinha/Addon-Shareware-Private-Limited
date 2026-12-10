import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
  const { organization } = useAuth();

  return (
    <div>
      <section className="eh-hero-gradient text-white py-5">
        <div className="container py-4">
          <div className="row align-items-center g-4">
            <div className="col-lg-7">
              <span className="badge bg-white text-primary mb-3 px-3 py-2 fw-semibold">
                Free Event Management &amp; Registration Platform
              </span>
              <h1 className="display-5 fw-bold mb-3">
                Launch Event Landing Pages &amp; Collect Registrations in Minutes
              </h1>
              <p className="lead opacity-90 mb-4">
                Sign up your organization, design custom event landing pages without code,
                build dynamic registration forms, manage ticket categories, and export attendee data.
              </p>
              <div className="d-flex flex-wrap gap-3">
                {organization ? (
                  <Link to="/dashboard" className="btn btn-light btn-lg fw-semibold text-primary px-4">
                    Go to Organization Dashboard
                  </Link>
                ) : (
                  <>
                    <Link to="/signup" className="btn btn-light btn-lg fw-semibold text-primary px-4">
                      Get Started Free
                    </Link>
                    <Link to="/login" className="btn btn-outline-light btn-lg px-4">
                      Organization Login
                    </Link>
                  </>
                )}
              </div>
            </div>
            <div className="col-lg-5">
              <div className="bg-white text-dark rounded-4 p-4 shadow-lg">
                <h5 className="fw-bold mb-3">Everything Built In</h5>
                <ul className="list-unstyled mb-0 d-grid gap-2">
                  <li><i className="bi bi-check-circle-fill text-success me-2"></i>No-Code Landing Page Builder (2 Templates)</li>
                  <li><i className="bi bi-check-circle-fill text-success me-2"></i>Dynamic Registration Form Builder</li>
                  <li><i className="bi bi-check-circle-fill text-success me-2"></i>Ticket Categories &amp; Real-Time Capacity Control</li>
                  <li><i className="bi bi-check-circle-fill text-success me-2"></i>Public Shareable Links &amp; QR Code Passes</li>
                  <li><i className="bi bi-check-circle-fill text-success me-2"></i>Search, Filter &amp; One-Click CSV Export</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
