import express, { Request, Response } from 'express';
import axios, { AxiosInstance } from 'axios';
import 'dotenv/config'; // Loads .env file

// --- Configuration ---
const PORT = process.env.PORT || 12010;
const RADARR_URL = process.env.RADARR_URL;
const RADARR_API_KEY = process.env.RADARR_API_KEY;

// --- Basic Validation ---
if (!RADARR_URL || !RADARR_API_KEY) {
  console.error("FATAL ERROR: RADARR_URL and RADARR_API_KEY must be defined in your environment variables.");
  process.exit(1);
}

// --- Radarr API Client ---
const radarrApi: AxiosInstance = axios.create({
  baseURL: RADARR_URL,
  headers: {
    'X-Api-Key': RADARR_API_KEY,
  },
});

// --- MCP Tool Definitions ---
const tools = [
  {
    name: 'listMovies',
    description: 'Retrieves a list of all movies currently being tracked by Radarr.',
    inputSchema: {
      type: 'object',
      properties: {},
      required: []
    },
  },
  {
    name: 'getCalendar',
    description: 'Fetches a list of upcoming and recently released movies from the Radarr calendar for a given date range.',
    inputSchema: {
      type: 'object',
      properties: {
        startDate: { type: 'string', format: 'date', description: "Start date in YYYY-MM-DD format. Defaults to today if not provided." },
        endDate: { type: 'string', format: 'date', description: "End date in YYYY-MM-DD format. Defaults to 7 days from start date if not provided." }
      },
      required: []
    },
  },
  {
    name: 'lookupMovie',
    description: 'Searches for a new movie by name to get its details required for adding it.',
    inputSchema: {
      type: 'object',
      properties: {
        searchTerm: { type: 'string', description: 'The name of the movie to search for.' },
      },
      required: ['searchTerm'],
    },
  },
  {
    name: 'addMovie',
    description: 'Adds a new movie to Radarr. Requires details typically obtained from lookupMovie, along with user preferences like quality profile and root folder.',
    inputSchema: {
      type: 'object',
      properties: {
        tmdbId: { type: 'number', description: 'The TMDB ID of the movie to add. Found via lookupMovie.' },
        title: { type: 'string', description: 'The title of the movie.' },
        qualityProfileId: { type: 'number', description: 'The ID of the quality profile to use. The user must provide this.' },
        rootFolderPath: { type: 'string', description: 'The absolute path on the server where the movie should be stored. The user must provide this.' },
        monitored: { type: 'boolean', description: 'Set to true to monitor the movie for download. Defaults to true.' },
        searchForMovie: { type: 'boolean', description: 'Set to true to search for the movie after adding. Defaults to false.' }
      },
      required: ['tmdbId', 'title', 'qualityProfileId', 'rootFolderPath'],
    },
  },
  {
    name: 'getMovieFiles',
    description: 'Retrieves all movie files for a specific movie. Useful for checking download status and file information.',
    inputSchema: {
      type: 'object',
      properties: {
        movieId: { type: 'number', description: 'The ID of the movie to get files for. Can be found via listMovies.' },
        movieTitle: { type: 'string', description: 'Alternative: The title of the movie to search for. Will be used to find the movie ID if movieId is not provided.' }
      },
      required: [],
    },
  },
  {
    name: 'searchMovie',
    description: 'Triggers Radarr to actively search for a specific movie. This will queue download searches for the movie.',
    inputSchema: {
      type: 'object',
      properties: {
        movieId: { type: 'number', description: 'The ID of the movie to search for. Can be found via listMovies.' },
        movieTitle: { type: 'string', description: 'Alternative: The title of the movie to search for. Will be used to find the movie ID if movieId is not provided.' }
      },
      required: [],
    },
  }
];

// Legacy tool format for backward compatibility with mcp.discover
const legacyTools = [
  {
    type: 'function',
    function: {
      name: 'listMovies',
      description: 'Retrieves a list of all movies currently being tracked by Radarr.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getCalendar',
      description: 'Fetches a list of upcoming and recently released movies from the Radarr calendar for a given date range.',
      parameters: {
        type: 'object',
        properties: {
            startDate: { type: 'string', format: 'date', description: "Start date in YYYY-MM-DD format. Defaults to today if not provided." },
            endDate: { type: 'string', format: 'date', description: "End date in YYYY-MM-DD format. Defaults to 7 days from start date if not provided." }
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'lookupMovie',
      description: 'Searches for a new movie by name to get its details required for adding it.',
      parameters: {
        type: 'object',
        properties: {
          searchTerm: { type: 'string', description: 'The name of the movie to search for.' },
        },
        required: ['searchTerm'],
      },
    },
  },
  {
    type: 'function',
    function: {
        name: 'addMovie',
        description: 'Adds a new movie to Radarr. Requires details typically obtained from lookupMovie, along with user preferences like quality profile and root folder.',
        parameters: {
            type: 'object',
            properties: {
                tmdbId: { type: 'number', description: 'The TMDB ID of the movie to add. Found via lookupMovie.' },
                title: { type: 'string', description: 'The title of the movie.' },
                qualityProfileId: { type: 'number', description: 'The ID of the quality profile to use. The user must provide this.' },
                rootFolderPath: { type: 'string', description: 'The absolute path on the server where the movie should be stored. The user must provide this.' },
                monitored: { type: 'boolean', description: 'Set to true to monitor the movie for download. Defaults to true.' },
                searchForMovie: { type: 'boolean', description: 'Set to true to search for the movie after adding. Defaults to false.' }
            },
            required: ['tmdbId', 'title', 'qualityProfileId', 'rootFolderPath'],
        },
    },
  },
  {
    type: 'function',
    function: {
        name: 'getMovieFiles',
        description: 'Retrieves all movie files for a specific movie. Useful for checking download status and file information.',
        parameters: {
            type: 'object',
            properties: {
                movieId: { type: 'number', description: 'The ID of the movie to get files for. Can be found via listMovies.' },
                movieTitle: { type: 'string', description: 'Alternative: The title of the movie to search for. Will be used to find the movie ID if movieId is not provided.' }
            },
            required: [],
        },
    },
  },
  {
    type: 'function',
    function: {
        name: 'searchMovie',
        description: 'Triggers Radarr to actively search for a specific movie. This will queue download searches for the movie.',
        parameters: {
            type: 'object',
            properties: {
                movieId: { type: 'number', description: 'The ID of the movie to search for. Can be found via listMovies.' },
                movieTitle: { type: 'string', description: 'Alternative: The title of the movie to search for. Will be used to find the movie ID if movieId is not provided.' }
            },
            required: [],
        },
    },
  }
];

// --- Tool Implementation ---
const toolImplementations: { [key: string]: (params: any) => Promise<any> } = {
  listMovies: async () => {
    const { data } = await radarrApi.get('/api/v3/movie');
    // Return a simplified list for cleaner AI output
    return data.map((movie: any) => ({
      id: movie.id,
      title: movie.title,
      year: movie.year,
      status: movie.status,
      monitored: movie.monitored,
      hasFile: movie.hasFile,
      downloaded: movie.downloaded,
      tmdbId: movie.tmdbId
    }));
  },

  getCalendar: async ({ startDate, endDate }: { startDate?: string; endDate?: string }) => {
    const start = startDate || new Date().toISOString().split('T')[0];
    const end = endDate || new Date(new Date(start).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    const { data } = await radarrApi.get('/api/v3/calendar', {
        params: { start, end, unmonitored: false }
    });

    return data.map((movie: any) => ({
        title: movie.title,
        year: movie.year,
        status: movie.status,
        releaseDate: movie.physicalRelease || movie.digitalRelease || movie.inCinemas,
        hasFile: movie.hasFile,
        monitored: movie.monitored,
        tmdbId: movie.tmdbId
    }));
  },

  lookupMovie: async ({ searchTerm }: { searchTerm: string }) => {
    const { data } = await radarrApi.get('/api/v3/movie/lookup', { params: { term: searchTerm } });
    if(data.length === 0) return "No movies found matching that term.";
    // Return key details needed for adding the movie
    return data.map((movie: any) => ({
        title: movie.title,
        year: movie.year,
        tmdbId: movie.tmdbId,
        imdbId: movie.imdbId,
        overview: movie.overview,
        runtime: movie.runtime,
        genres: movie.genres?.map((g: any) => g.name) || [],
        ratings: movie.ratings
    }));
  },
  
  addMovie: async ({
    tmdbId,
    title,
    qualityProfileId,
    rootFolderPath,
    monitored = true,
    searchForMovie = false
  }: {
    tmdbId: number;
    title: string;
    qualityProfileId: number;
    rootFolderPath: string;
    monitored?: boolean;
    searchForMovie?: boolean;
  }) => {
      // First, lookup the full movie object from Radarr using the tmdbId to ensure we have all required fields.
      const { data: movieData } = await radarrApi.get('/api/v3/movie/lookup', { params: { term: `tmdb:${tmdbId}` } });
      if (!movieData || movieData.length === 0) {
          throw new Error(`Could not find movie with tmdbId: ${tmdbId}`);
      }
      const movieToAdd = movieData[0];
  
      // Construct the payload for the POST request
      const payload = {
          ...movieToAdd, // Use the full object from the lookup
          qualityProfileId,
          rootFolderPath,
          monitored,
          addOptions: {
              searchForMovie
          }
      };
      
      const { data } = await radarrApi.post('/api/v3/movie', payload);
      return { success: true, title: data.title, id: data.id, message: "Movie added successfully." };
  },

  getMovieFiles: async ({ movieId, movieTitle }: { movieId?: number; movieTitle?: string }) => {
    let targetMovieId = movieId;
    
    // If movieId is not provided, try to find it using movieTitle
    if (!targetMovieId && movieTitle) {
      const { data: allMovies } = await radarrApi.get('/api/v3/movie');
      const foundMovie = allMovies.find((movie: any) =>
        movie.title.toLowerCase().includes(movieTitle.toLowerCase())
      );
      
      if (!foundMovie) {
        return `No movie found matching title: "${movieTitle}"`;
      }
      
      targetMovieId = foundMovie.id;
    }
    
    if (!targetMovieId) {
      return "Either movieId or movieTitle must be provided.";
    }
    
    // Get all movie files for the movie
    const { data: movieFiles } = await radarrApi.get('/api/v3/moviefile', {
      params: { movieId: targetMovieId }
    });
    
    if (movieFiles.length === 0) {
      return `No movie files found for movie ID: ${targetMovieId}`;
    }
    
    // Return simplified file information
    return {
      movieId: targetMovieId,
      totalFiles: movieFiles.length,
      files: movieFiles.map((file: any) => ({
        id: file.id,
        relativePath: file.relativePath,
        size: file.size,
        quality: file.quality?.quality?.name || 'Unknown',
        mediaInfo: {
          videoCodec: file.mediaInfo?.videoCodec,
          audioCodec: file.mediaInfo?.audioCodec,
          resolution: file.mediaInfo?.resolution,
          runtime: file.mediaInfo?.runTime
        }
      }))
    };
  },

  searchMovie: async ({ movieId, movieTitle }: { movieId?: number; movieTitle?: string }) => {
    let targetMovieId = movieId;
    
    // If movieId is not provided, try to find it using movieTitle
    if (!targetMovieId && movieTitle) {
      const { data: allMovies } = await radarrApi.get('/api/v3/movie');
      const foundMovie = allMovies.find((movie: any) =>
        movie.title.toLowerCase().includes(movieTitle.toLowerCase())
      );
      
      if (!foundMovie) {
        return `No movie found matching title: "${movieTitle}"`;
      }
      
      targetMovieId = foundMovie.id;
    }
    
    if (!targetMovieId) {
      return "Either movieId or movieTitle must be provided.";
    }
    
    // Trigger a movie search command
    const commandPayload = {
      name: "MoviesSearch",
      movieIds: [targetMovieId]
    };
    
    try {
      const { data: command } = await radarrApi.post('/api/v3/command', commandPayload);
      
      return {
        success: true,
        message: `Search command queued for movie ID: ${targetMovieId}`,
        commandId: command.id,
        commandName: command.name,
        status: command.status || 'queued',
        movieId: targetMovieId
      };
    } catch (error: any) {
      return {
        success: false,
        message: `Failed to queue search command: ${error.response?.data?.message || error.message}`,
        movieId: targetMovieId
      };
    }
  }
};

// --- Express Server Setup ---
const app = express();

// Add CORS middleware for metamcp compatibility
app.use((req: Request, res: Response, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  
  next();
});

app.use(express.json());

// Add connection logging middleware
app.use((req: Request, res: Response, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path} from ${req.ip}`);
  next();
});

// MCP Endpoint
app.post('/mcp', async (req: Request, res: Response) => {
  const { jsonrpc, method, params, id } = req.body;

  if (jsonrpc !== '2.0' || !method) {
    return res.status(400).json({ jsonrpc: '2.0', error: { code: -32600, message: 'Invalid Request' }, id: id || null });
  }

  try {
    let result;
    if (method === 'mcp.discover') {
      result = { tools: legacyTools };
    } else if (method === 'initialize') {
      // Standard MCP initialization
      result = {
        protocolVersion: '2024-11-05',
        capabilities: {
          tools: {}
        },
        serverInfo: {
          name: 'radarr-mcp-server',
          version: '1.0.0'
        }
      };
    } else if (method === 'tools/list') {
      // Standard MCP tools list
      result = { tools };
    } else if (method === 'tools/call') {
      // Standard MCP tool call
      const { name, arguments: args } = params;
      const toolImplementation = toolImplementations[name];
      if (!toolImplementation) {
        throw { code: -32601, message: 'Tool not found' };
      }
      const toolResult = await toolImplementation(args || {});
      result = {
        content: [
          {
            type: 'text',
            text: typeof toolResult === 'string' ? toolResult : JSON.stringify(toolResult, null, 2)
          }
        ]
      };
    } else if (method === 'notifications/initialized') {
      // Standard MCP notification - just acknowledge
      result = {};
    } else {
      const toolImplementation = toolImplementations[method];
      if (!toolImplementation) {
        throw { code: -32601, message: 'Method not found' };
      }
      result = await toolImplementation(params || {});
    }
    return res.json({ jsonrpc: '2.0', result, id });
  } catch (error: any) {
    console.error(`Error processing method '${method}':`, error.response?.data || error.message);
    const code = error.code || -32603;
    const message = error.response?.data?.message || error.message || 'Internal error';
    return res.status(500).json({ jsonrpc: '2.0', error: { code, message }, id });
  }
});

// Health Check Endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Radarr MCP Server running on http://localhost:${PORT}`);
  console.log(`MCP endpoint available at http://localhost:${PORT}/mcp`);
});