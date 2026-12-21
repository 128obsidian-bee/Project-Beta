CREATE DATABASE IF NOT EXISTS lyfjshs_leave
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE lyfjshs_leave;

CREATE TABLE IF NOT EXISTS leave_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(180) NOT NULL,
  teacher_id VARCHAR(60) NOT NULL,
  contact VARCHAR(10) NOT NULL,

  department ENUM('TVL','STEM','HUMSS','ABM') NOT NULL,

  leave_type ENUM(
    'Emergency Leave',
    'Sick Leave',
    'Maternity Leave',
    'Paternity Leave',
    'Vacation Leave (VA)',
    'Solo Parent Leave',
    'Study Leave'
  ) NOT NULL,

  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NULL,

  status ENUM('Pending','Approved','Rejected')
    NOT NULL DEFAULT 'Pending',

  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at DATETIME NULL,

  INDEX idx_teacher_id (teacher_id),
  INDEX idx_department_dates (department,start_date,end_date),
  INDEX idx_status (status)

) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;
