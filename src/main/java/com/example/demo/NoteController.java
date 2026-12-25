package com.example.demo;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/notes")
public class NoteController {

    private static final Set<String> VALID_COLORS = Set.of("amber", "rose", "emerald", "plum");

    private final NoteRepository repository;

    public NoteController(NoteRepository repository) {
        this.repository = repository;
    }

    public record NoteRequest(String title, String content, String color, Boolean pinned) {}

    @GetMapping
    public List<Note> all() {
        return repository.findAll(Sort.by(Sort.Order.desc("pinned"), Sort.Order.desc("id")));
    }

    @PostMapping
    public Note add(@RequestBody NoteRequest input) {
        Note note = new Note();
        note.setTitle(validateTitle(input.title()));
        note.setContent(sanitizeContent(input.content()));
        note.setColor(normalizeColor(input.color()));
        note.setPinned(Boolean.TRUE.equals(input.pinned()));
        note.setCreatedAt(Instant.now().toString());
        return repository.save(note);
    }

    @PutMapping("/{id}")
    public Note update(@PathVariable Long id, @RequestBody NoteRequest input) {
        Note note = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Note not found"));
        note.setTitle(validateTitle(input.title()));
        note.setContent(sanitizeContent(input.content()));
        note.setColor(normalizeColor(input.color()));
        if (input.pinned() != null) {
            note.setPinned(input.pinned());
        }
        return repository.save(note);
    }

    @PutMapping("/{id}/pin")
    public Note togglePin(@PathVariable Long id) {
        Note note = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Note not found"));
        note.setPinned(!note.isPinned());
        return repository.save(note);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        repository.deleteById(id);
    }

    private String validateTitle(String rawTitle) {
        if (rawTitle == null || rawTitle.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Note title must be 1 to 120 characters");
        }
        String trimmed = rawTitle.trim();
        if (trimmed.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Note title must be 1 to 120 characters");
        }
        return trimmed;
    }

    private String sanitizeContent(String rawContent) {
        if (rawContent == null) {
            return "";
        }
        String trimmed = rawContent.trim();
        if (trimmed.length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Note content must be 1000 characters or fewer");
        }
        return trimmed;
    }

    private String normalizeColor(String rawColor) {
        if (rawColor == null || rawColor.isBlank()) {
            return "amber";
        }
        String lower = rawColor.trim().toLowerCase();
        return VALID_COLORS.contains(lower) ? lower : "amber";
    }
}
