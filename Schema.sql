Database Schema:--- ============================================================================
-- MERU UNIVERSITY DIGITAL QUEUE MANAGEMENT SYSTEM
-- COMPLETE DATABASE SCHEMA
-- ============================================================================
-- This is the comprehensive database schema for the entire queue management
-- system including all tables, indexes, relationships, and demo data.
-- ============================================================================

-- Create database if it doesn't exist
CREATE DATABASE IF NOT EXISTS meru_queue_system;
USE meru_queue_system;

-- ============================================================================
-- CORE TABLES
-- ============================================================================

-- 1. DEPARTMENTS TABLE
-- Stores information about service departments (Finance, Admissions, ICT Support)
CREATE TABLE IF NOT EXISTS departments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  service_windows INT DEFAULT 3,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. QUEUE ENTRIES TABLE (CORE - All Queue Numbers)
-- Main table storing all queue entries with complete lifecycle tracking
CREATE TABLE IF NOT EXISTS queue_entries (
  id INT PRIMARY KEY AUTO_INCREMENT,
  queue_number VARCHAR(20) NOT NULL UNIQUE,
  department_id INT NOT NULL,
  status ENUM('waiting', 'serving', 'completed', 'cancelled', 'held', 'skipped') DEFAULT 'waiting',
  priority_level ENUM('normal', 'high', 'urgent') DEFAULT 'normal',
  special_category VARCHAR(100) NULL,
  special_notes TEXT NULL,
  requires_accommodation BOOLEAN DEFAULT FALSE,
  held_reason VARCHAR(200) NULL,
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  service_started_at TIMESTAMP NULL,
  held_at TIMESTAMP NULL,
  resumed_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  service_duration_seconds INT,
  window_number INT,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  INDEX idx_department (department_id),
  INDEX idx_status (status),
  INDEX idx_priority (priority_level),
  INDEX idx_special_category (special_category),
  INDEX idx_generated_at (generated_at)
);

-- 3. STAFF TABLE
-- Staff member accounts and access control
CREATE TABLE IF NOT EXISTS staff (
  id INT PRIMARY KEY AUTO_INCREMENT,
  staff_id VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100),
  department_id INT,
  window_number INT,
  is_active BOOLEAN DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  INDEX idx_staff_id (staff_id)
);

-- 4. ADMIN USERS TABLE
-- Administrative users with system-wide access
CREATE TABLE IF NOT EXISTS admin_users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100),
  is_active BOOLEAN DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_username (username)
);

-- 5. SESSIONS TABLE
-- Authentication session management
CREATE TABLE IF NOT EXISTS sessions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  session_token VARCHAR(255) NOT NULL UNIQUE,
  user_type ENUM('staff', 'admin') NOT NULL,
  user_id INT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_session_token (session_token),
  INDEX idx_expires_at (expires_at)
);

-- ============================================================================
-- ENHANCEMENT TABLES - PRIORITY HANDLING
-- ============================================================================

-- 6. SERVICE CATEGORIES TABLE
-- Define service types and their priority levels
CREATE TABLE IF NOT EXISTS service_categories (
  id INT PRIMARY KEY AUTO_INCREMENT,
  category_name VARCHAR(100) NOT NULL,
  category_type ENUM('normal', 'priority', 'urgent') DEFAULT 'normal',
  department_id INT,
  description TEXT,
  priority_level INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  INDEX idx_department (department_id)
);

-- ============================================================================
-- ENHANCEMENT TABLES - AUDIT & TRACKING
-- ============================================================================

-- 7. QUEUE STATUS HISTORY TABLE
-- Audit trail for all queue entry status changes
CREATE TABLE IF NOT EXISTS queue_status_history (
  id INT PRIMARY KEY AUTO_INCREMENT,
  queue_entry_id INT NOT NULL,
  old_status VARCHAR(50),
  new_status VARCHAR(50) NOT NULL,
  reason VARCHAR(200),
  changed_by_staff_id INT,
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (queue_entry_id) REFERENCES queue_entries(id),
  FOREIGN KEY (changed_by_staff_id) REFERENCES staff(id),
  INDEX idx_queue_entry (queue_entry_id),
  INDEX idx_changed_at (changed_at)
);

-- ============================================================================
-- ENHANCEMENT TABLES - STUDENT COMMUNICATION
-- ============================================================================

-- 8. STUDENT PREFERENCES TABLE
-- Student profile and notification preferences
CREATE TABLE IF NOT EXISTS student_preferences (
  id INT PRIMARY KEY AUTO_INCREMENT,
  student_id VARCHAR(50) NOT NULL UNIQUE,
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  email_address VARCHAR(100),
  phone_number VARCHAR(20),
  preferred_notification_channels JSON,
  enable_email_notifications BOOLEAN DEFAULT TRUE,
  enable_sms_notifications BOOLEAN DEFAULT FALSE,
  enable_in_app_notifications BOOLEAN DEFAULT TRUE,
  enable_push_notifications BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_student_id (student_id),
  INDEX idx_email (email_address)
);

-- 9. NOTIFICATIONS TABLE
-- Track all notifications sent to students
CREATE TABLE IF NOT EXISTS notifications (
  id INT PRIMARY KEY AUTO_INCREMENT,
  queue_entry_id INT,
  student_id VARCHAR(50),
  notification_type ENUM('email', 'sms', 'in_app', 'push') NOT NULL,
  notification_title VARCHAR(200),
  notification_message TEXT NOT NULL,
  queue_position INT,
  estimated_wait_minutes INT,
  is_sent BOOLEAN DEFAULT FALSE,
  sent_at TIMESTAMP NULL,
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (queue_entry_id) REFERENCES queue_entries(id),
  INDEX idx_student_id (student_id),
  INDEX idx_queue_entry (queue_entry_id),
  INDEX idx_is_sent (is_sent),
  INDEX idx_created_at (created_at)
);

-- ============================================================================
-- ENHANCEMENT TABLES - HARDWARE & KIOSK
-- ============================================================================

-- 10. KIOSK DEVICES TABLE
-- On-premises hardware devices (touchscreens, displays, call buttons)
CREATE TABLE IF NOT EXISTS kiosk_devices (
  id INT PRIMARY KEY AUTO_INCREMENT,
  device_id VARCHAR(100) NOT NULL UNIQUE,
  device_name VARCHAR(100),
  department_id INT NOT NULL,
  device_type ENUM('touchscreen_kiosk', 'queue_display', 'call_button') DEFAULT 'touchscreen_kiosk',
  location VARCHAR(200),
  is_active BOOLEAN DEFAULT TRUE,
  last_sync TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  INDEX idx_department (department_id),
  INDEX idx_device_id (device_id)
);

-- 11. QUEUE RECEIPTS TABLE
-- Receipts printed from kiosk devices
CREATE TABLE IF NOT EXISTS queue_receipts (
  id INT PRIMARY KEY AUTO_INCREMENT,
  queue_entry_id INT NOT NULL,
  receipt_number VARCHAR(50) NOT NULL UNIQUE,
  printed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  printed_by_device_id VARCHAR(100),
  qr_code_data TEXT,
  FOREIGN KEY (queue_entry_id) REFERENCES queue_entries(id),
  FOREIGN KEY (printed_by_device_id) REFERENCES kiosk_devices(device_id),
  INDEX idx_queue_entry (queue_entry_id),
  INDEX idx_printed_at (printed_at)
);

-- ============================================================================
-- ENHANCEMENT TABLES - ANALYTICS & REPORTING
-- ============================================================================

-- 12. QUEUE LOGS TABLE
-- Daily aggregated statistics (enhanced)
CREATE TABLE IF NOT EXISTS queue_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  department_id INT NOT NULL,
  date DATE NOT NULL,
  total_served INT DEFAULT 0,
  average_wait_time_seconds INT DEFAULT 0,
  average_service_time_seconds INT DEFAULT 0,
  peak_queue_size INT DEFAULT 0,
  priority_queue_count INT DEFAULT 0,
  urgent_queue_count INT DEFAULT 0,
  skipped_count INT DEFAULT 0,
  held_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  UNIQUE KEY unique_log (department_id, date),
  INDEX idx_date (date)
);

-- 13. DAILY REPORTS TABLE
-- Comprehensive daily reporting for each department
CREATE TABLE IF NOT EXISTS daily_reports (
  id INT PRIMARY KEY AUTO_INCREMENT,
  report_date DATE NOT NULL,
  department_id INT,
  total_queue_entries INT DEFAULT 0,
  total_served INT DEFAULT 0,
  total_skipped INT DEFAULT 0,
  total_held INT DEFAULT 0,
  total_cancelled INT DEFAULT 0,
  average_wait_time_seconds INT DEFAULT 0,
  average_service_duration_seconds INT DEFAULT 0,
  peak_queue_size INT DEFAULT 0,
  priority_customers_served INT DEFAULT 0,
  urgent_customers_served INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  UNIQUE KEY unique_report (report_date, department_id),
  INDEX idx_report_date (report_date)
);

-- ============================================================================
-- ENHANCEMENT TABLES - ACCESSIBILITY
-- ============================================================================

-- 14. ACCESSIBILITY SETTINGS TABLE
-- Track accessibility requirements and accommodations
CREATE TABLE IF NOT EXISTS accessibility_settings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  student_id VARCHAR(50),
  requires_wheelchair_access BOOLEAN DEFAULT FALSE,
  hearing_impaired BOOLEAN DEFAULT FALSE,
  visually_impaired BOOLEAN DEFAULT FALSE,
  mobility_assistance_needed BOOLEAN DEFAULT FALSE,
  service_animal_present BOOLEAN DEFAULT FALSE,
  sign_language_interpreter_needed BOOLEAN DEFAULT FALSE,
  large_print_needed BOOLEAN DEFAULT FALSE,
  audio_assistance_needed BOOLEAN DEFAULT FALSE,
  other_accommodations TEXT,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_student_id (student_id)
);

-- ============================================================================
-- DATA INSERTION - DEPARTMENTS
-- ============================================================================

INSERT INTO departments (name, description, service_windows) VALUES
('Finance', 'Fees payment, financial aid, and billing inquiries', 3),
('Admissions', 'Student registration, applications, and enrollment', 3),
('ICT Support', 'Technical support, system access, and IT assistance', 2);

-- ============================================================================
-- DATA INSERTION - STAFF MEMBERS
-- ============================================================================
-- Demo credentials: STF001, STF002, STF003, STF004 with password: demo123
-- Using bcrypt hash (simplified for demo - in production use proper hashing)

INSERT INTO staff (staff_id, password_hash, full_name, department_id, window_number, is_active) VALUES
('STF001', '$2a$10$YIjlrKvnWp8DnJvPjxfV2uIWMLjNgPslkuBU.LhHEeOWPVPhqJKv6', 'John Kipchoge', 1, 1, 1),
('STF002', '$2a$10$YIjlrKvnWp8DnJvPjxfV2uIWMLjNgPslkuBU.LhHEeOWPVPhqJKv6', 'Sarah Kipchoge', 1, 2, 1),
('STF003', '$2a$10$YIjlrKvnWp8DnJvPjxfV2uIWMLjNgPslkuBU.LhHEeOWPVPhqJKv6', 'Michael Kipchoge', 2, 1, 1),
('STF004', '$2a$10$YIjlrKvnWp8DnJvPjxfV2uIWMLjNgPslkuBU.LhHEeOWPVPhqJKv6', 'Grace Kipchoge', 3, 1, 1);

-- ============================================================================
-- DATA INSERTION - ADMIN USERS
-- ============================================================================
-- Demo credentials: admin with password: demo123

INSERT INTO admin_users (username, password_hash, full_name, is_active) VALUES
('admin', '$2a$10$YIjlrKvnWp8DnJvPjxfV2uIWMLjNgPslkuBU.LhHEeOWPVPhqJKv6', 'System Administrator', 1);

-- ============================================================================
-- DATA INSERTION - SERVICE CATEGORIES
-- ============================================================================
-- Define priority categories for urgent academic situations

INSERT INTO service_categories (category_name, category_type, department_id, description, priority_level) VALUES
('Registration Deadline', 'urgent', 2, 'Students registering before deadline', 3),
('Financial Aid Emergency', 'urgent', 1, 'Critical financial aid situations', 3),
('Special Accommodation Request', 'priority', NULL, 'Students requiring special accommodations', 2),
('Disability Services', 'priority', NULL, 'Students with disabilities needing assistance', 2),
('VIP/Official Visit', 'urgent', NULL, 'Visiting officials or VIP students', 3),
('Standard Service', 'normal', NULL, 'Regular student inquiries', 1);

-- ============================================================================
-- DATA INSERTION - KIOSK DEVICES
-- ============================================================================
-- Sample kiosk devices for hardware integration

INSERT INTO kiosk_devices (device_id, device_name, department_id, device_type, location, is_active) VALUES
('KIOSK-FIN-01', 'Finance Kiosk 1', 1, 'touchscreen_kiosk', 'Finance Office - Main Entrance', 1),
('KIOSK-ADM-01', 'Admissions Kiosk 1', 2, 'touchscreen_kiosk', 'Admissions Office - Main Hall', 1),
('DISP-FIN-01', 'Finance Display 1', 1, 'queue_display', 'Finance Office - Window Area', 1),
('DISP-ADM-01', 'Admissions Display 1', 2, 'queue_display', 'Admissions Office - Waiting Area', 1),
('BTN-ICT-01', 'ICT Call Button 1', 3, 'call_button', 'ICT Support - Service Area', 1);

-- ============================================================================
-- DATABASE SUMMARY
-- ============================================================================
-- Total Tables: 14
-- Core Tables: 5 (departments, queue_entries, staff, admin_users, sessions)
-- Enhancement Tables: 9 (service_categories, queue_status_history, student_preferences, 
--                        notifications, kiosk_devices, queue_receipts, queue_logs, 
--                        daily_reports, accessibility_settings)
-- 
-- Key Features Implemented:
-- 1. Core Queue Management (waiting, serving, completed, cancelled states)
-- 2. Priority Queue Handling (normal, high, urgent priority levels)
-- 3. Hold/Skip/Resume Functionality with audit trail
-- 4. Multi-channel Notifications (Email, SMS, In-app, Push)
-- 5. On-premises Kiosk Support with hardware integration
-- 6. Student Preferences & Accessibility Accommodations
-- 7. Comprehensive Analytics & Daily Reporting
-- 8. Role-based Access Control (Staff, Admin)
-- 9. Session Management & Authentication
-- 10. Service Categories with priority mapping
--
-- Indexes: 30+ performance indexes on frequently queried columns
-- Demo Data: 4 staff members, 1 admin, 3 departments, 5 kiosk devices
-- ============================================================================