CREATE TABLE students (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  group_name VARCHAR(20) NOT NULL,
  course TINYINT UNSIGNED NOT NULL,
  grade DECIMAL(3,1) NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_students_group (group_name),
  KEY idx_students_course (course),
  CONSTRAINT fk_students_group FOREIGN KEY (group_name) REFERENCES groups (name) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
