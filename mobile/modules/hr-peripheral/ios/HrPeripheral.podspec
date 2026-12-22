Pod::Spec.new do |s|
  s.name           = 'HrPeripheral'
  s.version        = '1.0.0'
  s.summary        = 'Broadcast heart rate as a Bluetooth heart-rate strap'
  s.description    = 'GATT Heart Rate service (0x180D) peripheral for the RowApp companion app'
  s.author         = ''
  s.homepage       = 'https://github.com/erik-metz/rowapp'
  s.platforms      = { :ios => '18.0' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'ActivityKit', 'CoreBluetooth', 'HealthKit', 'WatchConnectivity'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
