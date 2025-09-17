# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2024-01-17

### Added
- Initial MCP server implementation for Radarr integration
- `listMovies` tool to retrieve all tracked movies
- `getCalendar` tool to get upcoming and recent movie releases
- `lookupMovie` tool to search for new movies by name
- `addMovie` tool to add new movies to Radarr
- `getMovieFiles` tool to retrieve all movie files for a specific movie
- `searchMovie` tool to trigger Radarr to actively search for a specific movie
- Docker support for containerized deployment
- Health check endpoint
- Support for both standard MCP protocol and legacy tool discovery
- TMDB integration for movie identification
- Movie file management and search capabilities
- Comprehensive error handling and logging
- CORS support for web-based MCP clients

### Technical Details
- Built with TypeScript and Express.js
- Uses Radarr v3 API endpoints
- Supports both movie ID and movie title-based operations
- Implements MCP 2024-11-05 protocol specification
- Includes backward compatibility for legacy MCP discovery

### Configuration
- Environment-based configuration
- Configurable port (default: 12010)
- Radarr URL and API key configuration
- Docker deployment support