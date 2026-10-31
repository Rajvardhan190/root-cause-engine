package com.rootcause.server.catalog;

import com.rootcause.server.web.ApiError;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Connect a whole website or app in one step (requires a valid Bearer token).
 *
 *   POST /api/projects   {kind, name, frontendUrl?, backendUrl?, serverAddress?, dbHost?, dbPort?, dbType?}
 *
 * Creates a service for every part that was filled in, runs a first real
 * check of each, and links them into the standard chain. For an app project
 * the response also carries the app's API key (shown this one time only).
 */
@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projects;

    public ProjectController(ProjectService projects) {
        this.projects = projects;
    }

    /** Add one more part (website, backend, server or database) to an existing project. */
    @PostMapping("/{name}/parts")
    public ResponseEntity<?> addPart(@PathVariable String name, @Valid @RequestBody ProjectPartRequest request) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(projects.addPart(name, request));
        } catch (ProjectService.InvalidProjectException ex) {
            HttpStatus status = ex.getMessage().equals("That project doesn't exist.")
                    ? HttpStatus.NOT_FOUND : HttpStatus.BAD_REQUEST;
            return ResponseEntity.status(status).body(new ApiError("invalid_project", ex.getMessage()));
        }
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody ProjectRequest request) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(projects.create(request));
        } catch (ProjectService.InvalidProjectException ex) {
            return ResponseEntity.badRequest().body(new ApiError("invalid_project", ex.getMessage()));
        }
    }
}
