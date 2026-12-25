package com.example.demo;

import org.springframework.data.jpa.repository.JpaRepository;

// Spring writes the database code (save, find, delete) for us
public interface TaskRepository extends JpaRepository<Task, Long> {
}
