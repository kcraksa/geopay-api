import { Controller, Post, Get, Body, UseGuards, Req, Param, Query } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { GoogleMapsService } from '@/shared/google-maps/google-maps.service';
import { CreateBookingDto } from './dtos';

@ApiTags('Bookings')
@Controller('api/v1/bookings')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth('JWT')
export class BookingsController {
  constructor(
    private bookingsService: BookingsService,
    private googleMapsService: GoogleMapsService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new booking' })
  @ApiResponse({ status: 201, description: 'Booking created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input or no service available' })
  async createBooking(@Body() dto: CreateBookingDto, @Req() req: any) {
    return this.bookingsService.createBooking(req.user.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all bookings for current user' })
  @ApiResponse({ status: 200, description: 'Bookings retrieved successfully' })
  async getBookings(@Req() req: any) {
    return this.bookingsService.getBookingsByUser(req.user.userId);
  }

  @Get('search/places')
  @ApiOperation({ summary: 'Search places by text query' })
  @ApiQuery({ name: 'q', description: 'Search query' })
  @ApiResponse({ status: 200, description: 'Places found' })
  async searchPlaces(@Query('q') query: string) {
    if (!query) {
      return { results: [] };
    }
    const places = await this.googleMapsService.searchPlaces(query);
    return { results: places };
  }

  @Get('places/:placeId')
  @ApiOperation({ summary: 'Get place details by ID' })
  @ApiResponse({ status: 200, description: 'Place details retrieved' })
  @ApiResponse({ status: 400, description: 'Invalid place ID' })
  async getPlaceDetails(@Param('placeId') placeId: string) {
    return this.googleMapsService.getPlaceCoordinates(placeId);
  }

  @Get('autocomplete')
  @ApiOperation({ summary: 'Get place autocomplete predictions' })
  @ApiQuery({ name: 'input', description: 'Search input string' })
  @ApiQuery({
    name: 'lat',
    description: 'Optional latitude for location bias',
    required: false,
  })
  @ApiQuery({
    name: 'lng',
    description: 'Optional longitude for location bias',
    required: false,
  })
  @ApiQuery({
    name: 'radius',
    description: 'Optional search radius in meters',
    required: false,
  })
  @ApiResponse({
    status: 200,
    description: 'Autocomplete predictions retrieved',
    schema: {
      example: {
        predictions: [
          {
            placeId: 'ChIJ...',
            mainText: 'Jakarta',
            secondaryText: 'West Java, Indonesia',
            fullText: 'Jakarta, West Java, Indonesia',
          },
        ],
      },
    },
  })
  async getAutocompletePredictions(
    @Query('input') input: string,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radius') radius?: string,
  ) {
    if (!input) {
      return { predictions: [] };
    }

    const options = {
      location: lat && lng ? { lat: parseFloat(lat), lng: parseFloat(lng) } : undefined,
      radius: radius ? parseInt(radius, 10) : undefined,
    };

    const predictions = await this.googleMapsService.getAutocompletePredictions(input, options);
    return { predictions };
  }

  @Post('distance')
  @ApiOperation({ summary: 'Calculate distance between two points' })
  @ApiResponse({ status: 200, description: 'Distance calculated successfully' })
  async getDistance(
    @Body() dto: { origin: { lat: number; lng: number }; destination: { lat: number; lng: number } },
  ) {
    return this.googleMapsService.getDistanceMatrix(dto.origin, dto.destination);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get booking details by ID' })
  @ApiResponse({ status: 200, description: 'Booking retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async getBooking(@Param('id') id: string, @Req() req: any) {
    return this.bookingsService.getBookingById(id, req.user.userId);
  }
}
