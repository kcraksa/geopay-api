import { IsString, IsNumber, IsOptional, ValidateIf } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Create booking DTO - supports two ways to specify destination:
 * 1. googlePlaceId (preferred) - direct Google Place ID
 * 2. address - text address that will be geocoded
 */
export class CreateBookingDto {
  @ApiProperty({ 
    example: 'ChIJ7cv00DwsDMYRiUcr3iFABEA', 
    description: 'Google Place ID',
    required: false
  })
  @IsString()
  @IsOptional()
  googlePlaceId?: string;

  @ApiProperty({ 
    example: 'Jl. Sudirman, Jakarta, Indonesia', 
    description: 'Address to geocode',
    required: false
  })
  @IsString()
  @IsOptional()
  @ValidateIf((o) => !o.googlePlaceId)
  address?: string;

  @ApiProperty({ 
    example: -6.2088, 
    description: 'Destination latitude',
    required: false
  })
  @IsNumber()
  @IsOptional()
  destinationLat?: number;

  @ApiProperty({ 
    example: 106.8456, 
    description: 'Destination longitude',
    required: false
  })
  @IsNumber()
  @IsOptional()
  destinationLng?: number;
}

/**
 * Search places DTO for autocomplete functionality
 */
export class SearchPlacesDto {
  @ApiProperty({ example: 'Jakarta Central', description: 'Search query' })
  @IsString()
  query: string;
}
