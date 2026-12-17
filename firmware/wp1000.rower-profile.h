#pragma once

#include "../utils/macros.h"

// NOLINTBEGIN(cppcoreguidelines-macro-usage,cppcoreguidelines-macro-to-enum)
#define ENABLE_RUNTIME_SETTINGS true

#define DEVICE_NAME ESP Rowing Monitor
#define MODEL_NUMBER Generic Rower
#define ADD_BLE_SERVICE_TO_DEVICE_NAME false

// Machine settings
#define IMPULSES_PER_REVOLUTION 6
#define FLYWHEEL_INERTIA 0.72 // was 0.328 (matched the console distance, read 2-3x too little power), see docs/training-load.md
#define SPROCKET_RADIUS 1.50
#define CONCEPT_2_MAGIC_NUMBER 2.8

// Sensor signal filter settings
#define ROTATION_DEBOUNCE_TIME_MIN 7
#define ROWING_STOPPED_THRESHOLD_PERIOD 7'000

// Drag factor filter settings
#define GOODNESS_OF_FIT_THRESHOLD 0.9
#define MAX_DRAG_FACTOR_RECOVERY_PERIOD 6'000
#define LOWER_DRAG_FACTOR_THRESHOLD 4000 // with inertia 0.72 the WP1000 measures about 13000
#define UPPER_DRAG_FACTOR_THRESHOLD 30000
#define DRAG_COEFFICIENTS_ARRAY_LENGTH 1

// Stroke phase detection filter settings
#define MINIMUM_POWERED_TORQUE 0
#define MINIMUM_DRAG_TORQUE 0
#define STROKE_DETECTION_TYPE STROKE_DETECTION_SLOPE
#define MINIMUM_RECOVERY_SLOPE 0 // Only relevant if STROKE_DETECTION_TYPE is either BOTH or SLOPE
#define MINIMUM_RECOVERY_TIME 800
#define MINIMUM_DRIVE_TIME 400
#define IMPULSE_DATA_ARRAY_LENGTH 6
#define DRIVE_HANDLE_FORCES_MAX_CAPACITY 200
// #define FLOATING_POINT_PRECISION PRECISION_DOUBLE

// NOLINTEND(cppcoreguidelines-macro-usage,cppcoreguidelines-macro-to-enum)