plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "in.propertyintelligence.app"
    compileSdk = 36
    defaultConfig { applicationId = "in.propertyintelligence.app"; minSdk = 26; targetSdk = 36; versionCode = 1; versionName = "0.1.0" }
    buildFeatures { compose = true }
    composeOptions { kotlinCompilerExtensionVersion = "2.0.21" }
}
dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    debugImplementation("androidx.compose.ui:ui-tooling")
}
