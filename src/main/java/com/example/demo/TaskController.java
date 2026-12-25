package com.example.demo;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private static final Set<String> VALID_PRIORITIES = Set.of("LOW", "MEDIUM", "HIGH");
    private static final Pattern ISO_DATE = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");

    private final TaskRepository repository;

    public TaskController(TaskRepository repository) {
        this.repository = repository;
    }

    public record TaskRequest(
            String title,
            String notes,
            String priority,
            String category,
            String dueDate,
            Boolean done) {}

    @GetMapping
    public List<Task> all() {
        return repository.findAll(Sort.by(Sort.Direction.DESC, "id"));
    }

    @PostMapping
    public Task add(@RequestBody TaskRequest input) {
        String title = validateTitle(input.title());

        Task task = new Task();
        task.setTitle(title);
        task.setNotes(sanitizeNotes(input.notes()));
        task.setPriority(normalizePriority(input.priority()));
        task.setCategory(normalizeCategory(input.category()));
        task.setDueDate(normalizeDueDate(input.dueDate()));
        task.setDone(Boolean.TRUE.equals(input.done()));
        task.setCreatedAt(Instant.now().toString());
        return repository.save(task);
    }

    @PutMapping("/{id}")
    public Task update(@PathVariable Long id, @RequestBody TaskRequest input) {
        Task task = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found"));

        task.setTitle(validateTitle(input.title()));
        task.setNotes(sanitizeNotes(input.notes()));
        task.setPriority(normalizePriority(input.priority()));
        task.setCategory(normalizeCategory(input.category()));
        task.setDueDate(normalizeDueDate(input.dueDate()));
        if (input.done() != null) {
            task.setDone(input.done());
        }
        return repository.save(task);
    }

    @PutMapping("/{id}/toggle")
    public Task toggle(@PathVariable Long id) {
        Task task = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found"));
        task.setDone(!task.isDone());
        return repository.save(task);
    }

    @DeleteMapping("/completed")
    public Map<String, Integer> clearCompleted() {
        List<Task> completed = repository.findAll().stream()
                .filter(Task::isDone)
                .toList();
        repository.deleteAll(completed);
        return Map.of("deleted", completed.size());
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        repository.deleteById(id);
    }

    private String validateTitle(String rawTitle) {
        if (rawTitle == null || rawTitle.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Title must be 1 to 200 characters");
        }
        String trimmed = rawTitle.trim();
        if (trimmed.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Title must be 1 to 200 characters");
        }
        return trimmed;
    }

    private String sanitizeNotes(String rawNotes) {
        if (rawNotes == null) {
            return "";
        }
        String trimmed = rawNotes.trim();
        if (trimmed.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Notes must be 500 characters or fewer");
        }
        return trimmed;
    }

    private String normalizePriority(String rawPriority) {
        if (rawPriority == null || rawPriority.isBlank()) {
            return "MEDIUM";
        }
        String upper = rawPriority.trim().toUpperCase();
        return VALID_PRIORITIES.contains(upper) ? upper : "MEDIUM";
    }

    private String normalizeCategory(String rawCategory) {
        if (rawCategory == null || rawCategory.isBlank()) {
            return "Work";
        }
        String trimmed = rawCategory.trim();
        return trimmed.length() > 40 ? trimmed.substring(0, 40) : trimmed;
    }

    private String normalizeDueDate(String rawDueDate) {
        if (rawDueDate == null || rawDueDate.isBlank()) {
            return "";
        }
        String trimmed = rawDueDate.trim();
        return ISO_DATE.matcher(trimmed).matches() ? trimmed : "";
    }
}
