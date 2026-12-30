Reference the public enums, models, config slices, and layer contracts exported from `@node-in-layers/geo`.

```typescript
// src/types.ts
enum GeoNamespace {
  Core = '@node-in-layers/geo',
  Measurements = '@node-in-layers/geo/measurements',
  Populate = '@node-in-layers/geo/populate',
  Census = '@node-in-layers/geo/census',
  Cleanup = '@node-in-layers/geo/cleanup',
}

type GeoConfigProps = PopulateDomainConfig & CleanupDomainConfig
type GeoConfig = ConfigWith<[PopulateDomainConfig, CleanupDomainConfig]>

// src/core/types.ts
enum CoordKind {
  Lat = 'lat',
  Lon = 'lon',
}
enum CoordFormat {
  String = 'string',
  Protocol = 'protocol',
  Float = 'float',
}

type Coordinate = Readonly<{ lat: Lat; lon: Lon }>
type GeoPolygon = ReadonlyArray<Coordinate>
type BoundingBox = Readonly<{
  topLeft: Coordinate
  topRight: Coordinate
  bottomLeft: Coordinate
  bottomRight: Coordinate
}>

type GeoJsonPosition = readonly [number, number]
type GeoJsonCoordinates = ReadonlyArray<GeoJsonPosition>

type Shape = Readonly<{
  id: PrimaryKeyType
  geoJson: GeoJsonCoordinates
  crossesAntimeridian: boolean
  latTopInt: CoordinateProtocol
  latBottomInt: CoordinateProtocol
  lonLeftInt: CoordinateProtocol
  lonRightInt: CoordinateProtocol
  createdAt?: Date
  updatedAt?: Date
}>

type GeoModel = Readonly<{
  id: PrimaryKeyType
  lat: Lat
  lon: Lon
  latInt: CoordinateProtocol
  lonInt: CoordinateProtocol
  shapeId?: PrimaryKeyType
  createdAt?: Date
  updatedAt?: Date
}>

type Country = GeoModel & Readonly<{ name: string; iso2: string; iso3: string }>
type StateProvince = GeoModel &
  Readonly<{
    name: string
    code: string
    stateCode?: string
    countryId: PrimaryKeyType
  }>
type County = GeoModel &
  Readonly<{
    name: string
    code: string
    stateProvinceId: PrimaryKeyType
    countryId: PrimaryKeyType
  }>
type City = GeoModel &
  Readonly<{
    name: string
    stateProvinceId: PrimaryKeyType
    countryId: PrimaryKeyType
    countyId?: PrimaryKeyType
  }>
type PostalCode = GeoModel &
  Readonly<{
    code: string
    cityId: PrimaryKeyType
    stateProvinceId: PrimaryKeyType
    countryId: PrimaryKeyType
  }>
type Location = GeoModel &
  Readonly<{
    name: string
    postalCodeId: PrimaryKeyType
    cityId: PrimaryKeyType
    stateProvinceId: PrimaryKeyType
    countryId: PrimaryKeyType
    countyId?: PrimaryKeyType
    postalCode?: string
    city?: string
    stateProvince?: string
    country?: string
    county?: string
    metadata?: Metadata
  }>

type QueryBoundingBoxOfGeoModelsProps<T extends GeoModel> = Readonly<{
  model: OrmModel<T>
  boundingBox: BoundingBox
  options?: Readonly<{ maxResults?: number }>
}>

type QueryModelsWithinPolygonProps<T extends GeoModel> = Readonly<{
  model: OrmModel<T>
  polygon: GeoPolygon
  options?: Readonly<{ maxResults?: number }>
}>

type GeoCoreServices = Readonly<{
  queryBoundingBoxOfGeoModels: <T extends GeoModel>(
    props: QueryBoundingBoxOfGeoModelsProps<T>,
    crossLayerProps?: CrossLayerProps
  ) => Promise<ReadonlyArray<OrmModelInstance<T>>>
  queryModelsWithinPolygon: <T extends GeoModel>(
    props: QueryModelsWithinPolygonProps<T>,
    crossLayerProps?: CrossLayerProps
  ) => Promise<ReadonlyArray<OrmModelInstance<T>>>
  createShape: LayerFunction<
    ({
      id,
      geoJson,
    }: {
      id?: PrimaryKeyType
      geoJson: GeoJsonCoordinates
    }) => Promise<OrmModelInstance<Shape>>
  >
  findShapesWithCoordinateInside: LayerFunction<
    ({
      coordinate,
    }: {
      coordinate: Coordinate
    }) => Promise<ReadonlyArray<Shape>>
  >
}>

type GeoCoreServicesLayer = Readonly<{
  [GeoNamespace.Core]: GeoCoreServices & {
    cruds: {
      Countries: ModelCrudsFunctions<Country>
      StateProvinces: ModelCrudsFunctions<StateProvince>
      Counties: ModelCrudsFunctions<County>
      Cities: ModelCrudsFunctions<City>
      PostalCodes: ModelCrudsFunctions<PostalCode>
      Locations: ModelCrudsFunctions<Location>
      Shapes: ModelCrudsFunctions<Shape>
    }
  }
}>

// src/measurements/types.ts
enum DistanceUnit {
  Miles = 'miles',
  Meters = 'meters',
  Kilometers = 'kilometers',
  Feet = 'feet',
}

type DistanceValueForUnit<U extends DistanceUnit> =
  U extends DistanceUnit.Meters
    ? DistanceMeters
    : U extends DistanceUnit.Kilometers
      ? DistanceKilometers
      : U extends DistanceUnit.Miles
        ? DistanceMiles
        : U extends DistanceUnit.Feet
          ? DistanceFeet
          : never

type DistanceInUnit<U extends DistanceUnit> = Readonly<{
  value: DistanceValueForUnit<U>
  unit: U
}>

type Distance =
  | DistanceInUnit<DistanceUnit.Meters>
  | DistanceInUnit<DistanceUnit.Kilometers>
  | DistanceInUnit<DistanceUnit.Miles>
  | DistanceInUnit<DistanceUnit.Feet>

type QueryModelsFromDistanceProps<T extends GeoModel> = Readonly<{
  model: OrmModel<T>
  center: Coordinate
  distance: Distance
  options?: Readonly<{ maxResults?: number }>
}>

type MeasurementsServices = Readonly<{
  queryModelsFromDistance: <T extends GeoModel>(
    props: QueryModelsFromDistanceProps<T>,
    crossLayerProps?: CrossLayerProps
  ) => Promise<ReadonlyArray<OrmModelInstance<T>>>
}>

type MeasurementsServicesLayer = Readonly<{
  [GeoNamespace.Measurements]: MeasurementsServices
}>

// src/census/types.ts
type TigerPlace = Readonly<{
  id: PrimaryKeyType
  cityId: PrimaryKeyType
  placeGEOID: string
  createdAt?: Date
  updatedAt?: Date
}>

type CensusServices = Readonly<{
  resolveTigerYear: LayerFunction<
    (props: Readonly<{ year?: number }>) => Promise<number>
  >
  getTigerZipUrl: LayerFunction<
    (props: Readonly<{ layer: string; year: number }>) => Promise<string>
  >
  getTigerZipUrls: LayerFunction<
    (props: Readonly<{ layer: string; year: number }>) => Promise<string[]>
  >
  downloadToTemp: LayerFunction<
    (
      props: Readonly<{
        url: string
        destPath: string
        options?: Readonly<{ label?: string; downloadTimeoutMs?: number }>
      }>
    ) => Promise<string>
  >
  streamShapefileRecords: LayerFunction<
    (props: Readonly<{ zipPath: string }>) => AsyncGenerator<ShapefileRecord>
  >
}>

type CensusServicesLayer = Readonly<{
  [GeoNamespace.Census]: CensusServices &
    Readonly<{
      cruds: Readonly<{ TigerPlaces: ModelCrudsFunctions<TigerPlace> }>
    }>
}>

type CensusFeatures = Readonly<{
  populateStates: LayerFunction<
    (props?: Readonly<{ year?: number }>) => Promise<Response<void>>
  >
  populateCounties: LayerFunction<
    (props?: Readonly<{ year?: number }>) => Promise<Response<void>>
  >
  populateCities: LayerFunction<
    (
      props?: Readonly<{ year?: number; downloadTimeoutMs?: number }>
    ) => Promise<Response<void>>
  >
  addShapesToZipCodes: LayerFunction<
    (props?: Readonly<{ year?: number }>) => Promise<Response<void>>
  >
}>

type CensusFeaturesLayer = Readonly<{
  [GeoNamespace.Census]: CensusFeatures &
    Readonly<{
      cruds: Readonly<{ TigerPlaces: ModelCrudsFunctions<TigerPlace> }>
    }>
}>

// src/populate/types.ts & src/populate/config.ts
type PopulateConfigProps = Readonly<{
  countriesGeoJsonPath: string
  zipcodeCsvPath?: string
  zipcodeCsvColumnMap?: string
}>

type PopulateDomainConfig = Readonly<{
  [GeoNamespace.Populate]?: PopulateConfigProps
}>

type SyncUsZipcodesResult = Readonly<{ unmatchedZipcodes: number }>

type PopulateServices = Readonly<{
  readCountriesGeoJson: LayerFunction<() => Promise<GeoJsonFeatureCollection>>
  readZipcodeCsv: LayerFunction<() => Promise<ZipcodeCsvLookup>>
}>

type PopulateServicesLayer = Readonly<{
  [GeoNamespace.Populate]: PopulateServices
}>

type PopulateFeatures = Readonly<{
  syncCountries: LayerFunction<(props?: object) => Promise<Response<void>>>
  syncUsStates: LayerFunction<
    (props?: Readonly<{ year?: number }>) => Promise<Response<void>>
  >
  syncUsCounties: LayerFunction<
    (props?: Readonly<{ year?: number }>) => Promise<Response<void>>
  >
  syncUsCities: LayerFunction<
    (
      props?: Readonly<{ year?: number; downloadTimeoutMs?: number }>
    ) => Promise<Response<void>>
  >
  syncUsZipcodes: LayerFunction<
    (
      props?: Readonly<{ year?: number }>
    ) => Promise<Response<SyncUsZipcodesResult>>
  >
}>

type PopulateFeaturesLayer = Readonly<{
  [GeoNamespace.Populate]: PopulateFeatures
}>

// src/cleanup/types.ts & src/cleanup/config.ts
type CleanupConfig = Readonly<{
  batchSize?: number
  additionalShapeCleanupModels?: ReadonlyArray<string>
}>

type CleanupDomainConfig = Readonly<{
  [GeoNamespace.Cleanup]?: CleanupConfig
}>

type CleanupServices = Readonly<{
  cleanUpShapes: LayerFunction<() => Promise<void>>
}>

type CleanupServicesLayer = Readonly<{
  [GeoNamespace.Cleanup]: CleanupServices
}>

type CleanupFeatures = Readonly<{
  cleanUpShapes: LayerFunction<() => Promise<Response<void>>>
}>

type CleanupFeaturesLayer = Readonly<{
  [GeoNamespace.Cleanup]: CleanupFeatures
}>
```
