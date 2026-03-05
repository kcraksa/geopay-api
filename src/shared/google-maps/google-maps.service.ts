import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { Client } from '@googlemaps/google-maps-services-js';
import { PrismaService } from '../database/prisma.service';

export interface PlaceCoordinates {
  lat: number;
  lng: number;
  placeId: string;
  formattedAddress?: string;
}

@Injectable()
export class GoogleMapsService {
  private googleMapsClient: Client;
  private readonly logger = new Logger(GoogleMapsService.name);
  private readonly apiKey = process.env.GOOGLE_MAPS_API_KEY;
  private readonly cacheDurationMs = 90 * 24 * 60 * 60 * 1000; // 90 days

  constructor(private prisma: PrismaService) {
    this.logger.warn(`Google Maps API ${this.apiKey ? 'initialized' : 'not configured'}`);
    this.googleMapsClient = new Client();
  }

  /**
   * Validate that API key is set before using Google Maps API
   */
  private validateApiKey(): void {
    if (!this.apiKey) {
      throw new BadRequestException(
        'GOOGLE_MAPS_API_KEY environment variable is not set. Please configure it in .env file.',
      );
    }
  }


  /**
   * Get coordinates for a Google Place ID
   * Checks cache first, then fetches from Google API if not cached
   */
  async getPlaceCoordinates(googlePlaceId: string): Promise<PlaceCoordinates> {
    try {
      // Step 1: Check cache
      const cached = await this.prisma.placeCache.findUnique({
        where: { googlePlaceId },
      });

      if (cached && cached.expiresAt > new Date()) {
        this.logger.debug(`Cache hit for place ID: ${googlePlaceId}`);
        return {
          lat: cached.latitude,
          lng: cached.longitude,
          placeId: googlePlaceId,
          formattedAddress: undefined,
        };
      }

      // Step 2: Validate API key before calling Google API
      this.validateApiKey();

      // Step 3: Fetch from Google Places API
      this.logger.debug(`Fetching place details from Google API for: ${googlePlaceId}`);
      const response = await this.googleMapsClient.placeDetails({
        params: {
          place_id: googlePlaceId,
          key: this.apiKey!,
          fields: ['geometry', 'formatted_address', 'name'],
        },
      });

      if (response.data.status !== 'OK') {
        throw new BadRequestException(
          `Google Places API error: ${response.data.status}. ${response.data.error_message || ''}`,
        );
      }

      const place = response.data.result;

      if (!place.geometry?.location) {
        throw new BadRequestException('Place location data not available');
      }

      const coordinates: PlaceCoordinates = {
        lat: place.geometry.location.lat,
        lng: place.geometry.location.lng,
        placeId: googlePlaceId,
        formattedAddress: place.formatted_address,
      };

      // Step 3: Cache the result
      await this.prisma.placeCache.upsert({
        where: { googlePlaceId },
        update: {
          latitude: coordinates.lat,
          longitude: coordinates.lng,
          cachedAt: new Date(),
          expiresAt: new Date(Date.now() + this.cacheDurationMs),
        },
        create: {
          googlePlaceId,
          latitude: coordinates.lat,
          longitude: coordinates.lng,
          cachedAt: new Date(),
          expiresAt: new Date(Date.now() + this.cacheDurationMs),
        },
      });

      this.logger.debug(`Cached place: ${googlePlaceId} at ${coordinates.lat}, ${coordinates.lng}`);

      return coordinates;
    } catch (error) {
      this.logger.error(`Error fetching place coordinates for ${googlePlaceId}:`, error);

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException(
        `Failed to fetch place coordinates: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  /**
   * Search for places by text query
   * Useful for autocomplete and location search
   */
  async searchPlaces(query: string): Promise<PlaceCoordinates[]> {
    try {
      this.validateApiKey();
      this.logger.debug(`Searching places for query: ${query}`);

      const response = await this.googleMapsClient.textSearch({
        params: {
          query,
          key: this.apiKey!,
        },
      });

      if (response.data.status !== 'OK') {
        throw new BadRequestException(
          `Google Places API search error: ${response.data.status}. ${response.data.error_message || ''}`,
        );
      }

      const results = response.data.results
        .filter((place) => place.geometry?.location && place.place_id)
        .slice(0, 5)
        .map((place) => ({
          lat: place.geometry!.location.lat,
          lng: place.geometry!.location.lng,
          placeId: place.place_id!,
          formattedAddress: place.formatted_address,
        }));

      return results;
    } catch (error) {
      this.logger.error(`Error searching places for "${query}":`, error);

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException(
        `Failed to search places: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  /**
   * Get distance matrix between two points
   * Used for calculating ride distance and estimated time
   */
  async getDistanceMatrix(
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number },
  ): Promise<{
    distanceMeters: number;
    durationSeconds: number;
    distanceText: string;
    durationText: string;
  }> {
    try {
      this.validateApiKey();
      const response = await this.googleMapsClient.distancematrix({
        params: {
          origins: [`${origin.lat},${origin.lng}`],
          destinations: [`${destination.lat},${destination.lng}`],
          key: this.apiKey!,
        },
      });

      if (response.data.status !== 'OK') {
        throw new BadRequestException(
          `Google Distance Matrix API error: ${response.data.status}`,
        );
      }

      const element = response.data.rows[0].elements[0];

      if (element.status !== 'OK') {
        throw new BadRequestException(`Distance calculation failed: ${element.status}`);
      }

      return {
        distanceMeters: element.distance.value,
        durationSeconds: element.duration.value,
        distanceText: element.distance.text,
        durationText: element.duration.text,
      };
    } catch (error) {
      this.logger.error(`Error getting distance matrix:`, error);

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException(
        `Failed to get distance matrix: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  /**
   * Geocode an address to coordinates
   * Alternative to using place ID
   */
  async geocodeAddress(address: string): Promise<PlaceCoordinates> {
    try {
      this.validateApiKey();
      this.logger.debug(`Geocoding address: ${address}`);

      const response = await this.googleMapsClient.geocode({
        params: {
          address,
          key: this.apiKey!,
        },
      });

      if (response.data.status !== 'OK') {
        throw new BadRequestException(
          `Geocoding error: ${response.data.status}. ${response.data.error_message || ''}`,
        );
      }

      if (response.data.results.length === 0) {
        throw new BadRequestException(`Address not found: ${address}`);
      }

      const result = response.data.results[0];
      const placeId = result.place_id;

      const coordinates: PlaceCoordinates = {
        lat: result.geometry.location.lat,
        lng: result.geometry.location.lng,
        placeId,
        formattedAddress: result.formatted_address,
      };

      // Cache the result
      await this.prisma.placeCache.upsert({
        where: { googlePlaceId: placeId },
        update: {
          latitude: coordinates.lat,
          longitude: coordinates.lng,
          cachedAt: new Date(),
          expiresAt: new Date(Date.now() + this.cacheDurationMs),
        },
        create: {
          googlePlaceId: placeId,
          latitude: coordinates.lat,
          longitude: coordinates.lng,
          cachedAt: new Date(),
          expiresAt: new Date(Date.now() + this.cacheDurationMs),
        },
      });

      return coordinates;
    } catch (error) {
      this.logger.error(`Error geocoding address "${address}":`, error);

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException(
        `Failed to geocode address: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  /**
   * Get place autocomplete predictions
   * Useful for real-time autocomplete as user types
   */
  async getAutocompletePredictions(
    input: string,
    options?: {
      location?: { lat: number; lng: number };
      radius?: number;
      types?: string[];
    },
  ): Promise<
    Array<{
      placeId: string;
      mainText: string;
      secondaryText: string;
      fullText: string;
    }>
  > {
    try {
      if (!input || input.trim().length === 0) {
        return [];
      }

      this.validateApiKey();
      this.logger.debug(`Getting autocomplete predictions for: ${input}`);

      const params: any = {
        input: input.trim(),
        key: this.apiKey!,
      };

      if (options?.location) {
        params.location = options.location;
      }
      if (options?.radius) {
        params.radius = options.radius;
      }
      if (options?.types) {
        params.types = options.types;
      }

      const response = await this.googleMapsClient.placeAutocomplete({
        params,
      });

      if (response.data.status !== 'OK' && response.data.status !== 'ZERO_RESULTS') {
        throw new BadRequestException(
          `Google Places Autocomplete API error: ${response.data.status}. ${response.data.error_message || ''}`,
        );
      }

      const predictions = (response.data.predictions || [])
        .filter((prediction) => prediction.place_id)
        .slice(0, 8)
        .map((prediction) => ({
          placeId: prediction.place_id,
          mainText: prediction.structured_formatting?.main_text || prediction.description,
          secondaryText: prediction.structured_formatting?.secondary_text || '',
          fullText: prediction.description,
        }));

      return predictions;
    } catch (error) {
      this.logger.error(`Error getting autocomplete predictions for "${input}":`, error);

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException(
        `Failed to get autocomplete predictions: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}
