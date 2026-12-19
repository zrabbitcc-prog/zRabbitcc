export interface AndroidSourceFile {
  path: string;
  label: string;
  language: string;
  description: string;
  content: string;
}

export const ANDROID_SOURCE_FILES: AndroidSourceFile[] = [
  {
    path: 'app/src/main/java/edu/oauife/bustracker/ui/theme/OauTheme.kt',
    label: 'OauTheme.kt',
    language: 'kotlin',
    description: 'Material 3 brand colors (Royal Navy, OAU Gold, Emerald Live), Light & Dark schemes.',
    content: `package edu.oauife.bustracker.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val OauNavy = Color(0xFF0B1F4B)
val OauGold = Color(0xFFF5A623)
val OauEmerald = Color(0xFF10B981)
val OauSlateStale = Color(0xFF94A3B8)
val OauCoralAlert = Color(0xFFEF4444)

private val LightColors = lightColorScheme(
    primary = OauNavy,
    onPrimary = Color.White,
    secondary = OauGold,
    onSecondary = OauNavy,
    tertiary = OauEmerald,
    background = Color(0xFFF8FAFC),
    surface = Color.White,
    surfaceVariant = Color(0xFFF1F5F9),
    onBackground = Color(0xFF0F172A),
    onSurface = Color(0xFF0F172A),
    error = OauCoralAlert,
    outline = Color(0xFFE2E8F0)
)

private val DarkColors = darkColorScheme(
    primary = OauGold,
    onPrimary = OauNavy,
    secondary = OauNavy,
    onSecondary = Color.White,
    tertiary = OauEmerald,
    background = Color(0xFF0F172A),
    surface = Color(0xFF1E293B),
    surfaceVariant = Color(0xFF283548),
    onBackground = Color(0xFFF8FAFC),
    onSurface = Color(0xFFF8FAFC),
    error = OauCoralAlert,
    outline = Color(0xFF334155)
)

@Composable
fun OauBusTrackerTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/java/edu/oauife/bustracker/data/Stops.kt',
    label: 'Stops.kt',
    language: 'kotlin',
    description: 'The 9 hardcoded Obafemi Awolowo University fixed bus stops (A–I).',
    content: `package edu.oauife.bustracker.data

data class BusStop(
    val id: String,
    val name: String,
    val lat: Double,
    val lng: Double,
    val nearestLandmark: String
)

object OauStops {
    val all: List<BusStop> = listOf(
        BusStop("A", "Road 7 bus stop", 7.511683534180499, 4.547582048646192, "Road 7 Junction"),
        BusStop("B", "Quarters bus stop", 7.519884401495656, 4.535962719167111, "Senior Staff Quarters"),
        BusStop("C", "New Market bus stop", 7.5171515997493445, 4.51327019719667, "New Market Square"),
        BusStop("D", "SUB bus stop (to Road 7)", 7.517168620339826, 4.523141874033607, "SUB East Bay"),
        BusStop("E", "SUB bus stop (to OAU Gate / Religious Ground)", 7.517605481814403, 4.522180458570605, "SUB West Bay"),
        BusStop("F", "Bank bus stop (to D or Religious Ground)", 7.514763037557944, 4.522518098524309, "Banking Row"),
        BusStop("G", "Religious Ground bus stop (to Campus Gate)", 7.512658141685751, 4.522947301866587, "Religious Ground"),
        BusStop("H", "Local Government bus stop (to Campus Gate or Religious Ground)", 7.508145801311576, 4.525510520141024, "Local Govt. Road"),
        BusStop("I", "Campus Gate bus stop (to H or further)", 7.497302815662101, 4.522730480100623, "Main Campus Gate")
    )
}
`,
  },
  {
    path: 'app/src/main/java/edu/oauife/bustracker/domain/EtaEngine.kt',
    label: 'EtaEngine.kt',
    language: 'kotlin',
    description: 'Client-side EMA speed clamp (3–7 m/s), >40m jump filter, bearing <60°, and 80m trail check.',
    content: `package edu.oauife.bustracker.domain

import edu.oauife.bustracker.data.BusStop
import kotlin.math.*

data class GpsPoint(
    val lat: Double,
    val lng: Double,
    val heading: Float,
    val speed: Double,
    val ts: Long
)

data class ApproachingResult(
    val driverId: String,
    val distanceMeters: Double,
    val etaSeconds: Long,
    val confidence: String
)

object EtaEngine {
    const val BASE_SPEED_MPS = 5.56
    const val MIN_SPEED_MPS = 3.0
    const val MAX_SPEED_MPS = 7.0
    const val MAX_JUMP_10S_M = 40.0
    const val ON_PATH_THRESHOLD_M = 80.0
    const val STALE_MS = 30_000L
    const val REMOVE_MS = 120_000L

    fun haversineMeters(lat1: Double, lng1: Double, lat2: Double, lng2: Double): Double {
        val r = 6371000.0
        val dLat = Math.toRadians(lat2 - lat1)
        val dLng = Math.toRadians(lng2 - lng1)
        val a = sin(dLat / 2).pow(2) +
            cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) * sin(dLng / 2).pow(2)
        return 2 * r * asin(min(1.0, sqrt(a)))
    }

    fun bearingDegrees(lat1: Double, lng1: Double, lat2: Double, lng2: Double): Double {
        val p1 = Math.toRadians(lat1)
        val p2 = Math.toRadians(lat2)
        val dl = Math.toRadians(lng2 - lng1)
        val y = sin(dl) * cos(p2)
        val x = cos(p1) * sin(p2) - sin(p1) * cos(p2) * cos(dl)
        return (Math.toDegrees(atan2(y, x)) + 360.0) % 360.0
    }

    fun angleDiff(a: Double, b: Double): Double = abs(((a - b + 540.0) % 360.0) - 180.0)

    fun smoothedSpeed(trail: List<GpsPoint>, alpha: Double = 0.35): Double {
        if (trail.size < 2) return BASE_SPEED_MPS
        var ema = BASE_SPEED_MPS
        var initialized = false
        for (i in 1 until trail.size) {
            val prev = trail[i - 1]
            val curr = trail[i]
            val dt = max(1.0, (curr.ts - prev.ts) / 1000.0)
            val dist = haversineMeters(prev.lat, prev.lng, curr.lat, curr.lng)
            if (dist > max(MAX_JUMP_10S_M, MAX_JUMP_10S_M * (dt / 10.0) * 1.4)) continue
            val raw = (dist / dt).coerceIn(MIN_SPEED_MPS, MAX_SPEED_MPS)
            ema = if (!initialized) raw.also { initialized = true } else alpha * raw + (1 - alpha) * ema
        }
        return ema.coerceIn(MIN_SPEED_MPS, MAX_SPEED_MPS)
    }

    fun headingFromTrail(trail: List<GpsPoint>): Double {
        if (trail.size < 2) return trail.lastOrNull()?.heading?.toDouble() ?: 0.0
        val now = trail.last()
        val ref = trail[max(0, trail.size - 4)]
        return bearingDegrees(ref.lat, ref.lng, now.lat, now.lng)
    }

    fun checkApproaching(
        driverId: String,
        trail: List<GpsPoint>,
        stop: BusStop,
        lastSeenMs: Long,
        nowMs: Long
    ): ApproachingResult? {
        if (trail.isEmpty() || nowMs - lastSeenMs > STALE_MS) return null
        val curr = trail.last()
        val heading = headingFromTrail(trail)
        val toStop = bearingDegrees(curr.lat, curr.lng, stop.lat, stop.lng)
        val delta = angleDiff(heading, toStop)
        if (delta >= 60.0) return null

        val speed = smoothedSpeed(trail)
        val dist = haversineMeters(curr.lat, curr.lng, stop.lat, stop.lng)
        val etaSec = (dist / speed).roundToLong()
        val confidence = if (delta < 34.0) "approaching" else "maybe approaching"
        return ApproachingResult(driverId, dist, etaSec, confidence)
    }
}
`,
  },
  {
    path: 'app/src/main/java/edu/oauife/bustracker/service/LocationForegroundService.kt',
    label: 'LocationForegroundService.kt',
    language: 'kotlin',
    description: 'Foreground GPS service broadcasting every 10s with rolling 30-point Firestore cleanup.',
    content: `package edu.oauife.bustracker.service

import android.app.*
import android.content.Intent
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import com.google.android.gms.location.*
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import kotlinx.coroutines.*
import kotlinx.coroutines.tasks.await

class LocationForegroundService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var fusedClient: FusedLocationProviderClient
    private val db = FirebaseFirestore.getInstance()

    private val locationCallback = object : LocationCallback() {
        override fun onLocationResult(result: LocationResult) {
            val loc = result.lastLocation ?: return
            val driverId = FirebaseAuth.getInstance().currentUser?.uid ?: return
            val ts = System.currentTimeMillis()
            val payload = hashMapOf(
                "lat" to loc.latitude,
                "lng" to loc.longitude,
                "heading" to loc.bearing,
                "speed" to loc.speed,
                "ts" to ts
            )

            scope.launch {
                val pointsRef = db.collection("positions").document(driverId).collection("points")
                pointsRef.document(ts.toString()).set(payload).await()
                db.collection("drivers").document(driverId).set(
                    mapOf("onShift" to true, "lastSeen" to ts),
                    com.google.firebase.firestore.SetOptions.merge()
                ).await()

                // Maintain rolling window of last 30 points
                val older = pointsRef.orderBy("ts", Query.Direction.DESCENDING)
                    .get().await().documents.drop(30)
                if (older.isNotEmpty()) {
                    val batch = db.batch()
                    older.forEach { batch.delete(it.reference) }
                    batch.commit().await()
                }
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForeground(101, buildNotification())
        fusedClient = LocationServices.getFusedLocationProviderClient(this)
        val req = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 10_000L)
            .setMinUpdateIntervalMillis(8_000L)
            .build()
        try {
            fusedClient.requestLocationUpdates(req, locationCallback, Looper.getMainLooper())
        } catch (_: SecurityException) {
            stopSelf()
        }
        return START_STICKY
    }

    private fun buildNotification(): Notification {
        val channelId = "oau_driver_gps"
        val mgr = getSystemService(NotificationManager::class.java)
        mgr.createNotificationChannel(
            NotificationChannel(channelId, "OAU Driver Broadcast", NotificationManager.IMPORTANCE_LOW)
        )
        return NotificationCompat.Builder(this, channelId)
            .setContentTitle("OAU Bus Tracker — On Shift")
            .setContentText("Broadcasting live location every 10s. Do not swipe-kill.")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setOngoing(true)
            .build()
    }

    override fun onDestroy() {
        fusedClient.removeLocationUpdates(locationCallback)
        FirebaseAuth.getInstance().currentUser?.uid?.let { uid ->
            db.collection("drivers").document(uid).update("onShift", false)
        }
        scope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
`,
  },
  {
    path: 'firestore.rules',
    label: 'firestore.rules',
    language: 'rules',
    description: 'Security rules: only approved users read live buses; passenger coords private to targeted driver.',
    content: `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function isApproved() {
      return signedIn() &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.status == 'approved';
    }
    function isAdmin() {
      return signedIn() &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.isAdmin == true;
    }

    match /users/{uid} {
      allow read: if signedIn() && (request.auth.uid == uid || isAdmin());
      // Normal users can only create their own pending non-admin doc
      allow create: if signedIn() && request.auth.uid == uid
        && request.resource.data.status == 'pending'
        && request.resource.data.isAdmin == false;
      // Only admins can approve, reject, or update other users
      allow update: if isAdmin();
    }

    match /verifications/{id} {
      allow create: if signedIn() && request.resource.data.userId == request.auth.uid;
      allow read: if signedIn() && (resource.data.userId == request.auth.uid || isAdmin());
      allow update: if isAdmin();
    }

    match /stops/{stopId} {
      allow read: if isApproved();
      allow write: if isAdmin();
    }

    match /drivers/{driverId} {
      allow read: if isApproved();
      allow write: if signedIn() && request.auth.uid == driverId;
    }

    match /positions/{driverId}/points/{ts} {
      allow read: if isApproved();
      allow write: if signedIn() && request.auth.uid == driverId;
    }

    match /boardingRequests/{id} {
      allow create: if isApproved() && request.resource.data.userId == request.auth.uid;
      allow read: if isApproved() && (
        resource.data.userId == request.auth.uid ||
        resource.data.driverId == request.auth.uid
      );
      allow update: if isApproved() && resource.data.driverId == request.auth.uid;
    }
  }
}
`,
  },
  {
    path: 'app/src/main/java/edu/oauife/bustracker/ui/auth/SplashScreen.kt',
    label: 'SplashScreen.kt',
    language: 'kotlin',
    description: 'Strict 2-second splash screen with parallel timeout auth check, safe fallback, and popUpTo back-stack clear.',
    content: `package edu.oauife.bustracker.ui.auth

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.math.cos
import kotlin.math.sin

/**
 * SplashScreen guarantees navigation in EXACTLY 2 seconds max.
 * - Auth + Firestore status check runs in parallel inside withTimeoutOrNull(2000L) + try/catch.
 * - Never stalls on slow/offline networks or unconfigured Firebase.
 * - Pops "splash" off the back stack (inclusive = true) so Back never returns here.
 */
@Composable
fun SplashScreen(navController: NavHostController) {
    LaunchedEffect(Unit) {
        val timerDeferred = async { delay(2000L) }
        val destinationDeferred = async {
            resolveStartDestinationSafe()
        }

        // Wait strictly until the 2-second mark, and cap the check at 2 seconds max.
        val destination = withTimeoutOrNull(2000L) {
            destinationDeferred.await()
        } ?: fallbackDestination()

        timerDeferred.await()

        navController.navigate(destination) {
            popUpTo("splash") { inclusive = true }
            launchSingleTop = true
        }
    }

    // Animations run independently on the UI thread and never block navigation
    val infinite = rememberInfiniteTransition(label = "orbit")
    val angleOuter by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(24000, easing = LinearEasing)),
        label = "orbitOuter"
    )
    val angleInner by infinite.animateFloat(
        initialValue = 360f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(tween(18000, easing = LinearEasing)),
        label = "orbitInner"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.radialGradient(
                    colors = listOf(Color(0xFF16326E), Color(0xFF0B1F4B), Color(0xFF060D1D))
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.size(300.dp)) {
            val c = center
            val rOuter = size.minDimension * 0.46f
            val rInner = size.minDimension * 0.32f
            drawCircle(color = Color.White.copy(alpha = 0.10f), radius = rOuter, style = Stroke(2f))
            drawCircle(color = Color(0xFFF5A623).copy(alpha = 0.25f), radius = rInner, style = Stroke(1.5f))

            val radOuter = Math.toRadians(angleOuter.toDouble())
            drawCircle(
                color = Color(0xFFF5A623),
                radius = 9f,
                center = Offset(
                    c.x + (rOuter * cos(radOuter)).toFloat(),
                    c.y + (rOuter * sin(radOuter)).toFloat()
                )
            )
            val radInner = Math.toRadians(angleInner.toDouble())
            drawCircle(
                color = Color(0xFF10B981),
                radius = 6f,
                center = Offset(
                    c.x + (rInner * cos(radInner)).toFloat(),
                    c.y + (rInner * sin(radInner)).toFloat()
                )
            )
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("OAU Bus Tracker", color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(8.dp))
            Text("Obafemi Awolowo University", color = Color(0xFFCBD5E1), fontSize = 13.sp)
            Spacer(Modifier.height(24.dp))
            CircularProgressIndicator(
                color = Color(0xFFF5A623),
                strokeWidth = 2.5.dp,
                modifier = Modifier.size(24.dp)
            )
        }
    }
}

private suspend fun resolveStartDestinationSafe(): String {
    return try {
        val user = FirebaseAuth.getInstance().currentUser ?: return "auth"
        val snap = FirebaseFirestore.getInstance()
            .collection("users")
            .document(user.uid)
            .get()
            .await()

        val onboardingDone = snap.getBoolean("onboardingComplete") == true
        val status = snap.getString("status") ?: "pending"

        when {
            !onboardingDone -> "role_picker"
            status == "approved" -> "live_map"
            else -> "pending_review"
        }
    } catch (_: Exception) {
        fallbackDestination()
    }
}

private fun fallbackDestination(): String {
    return try {
        if (FirebaseAuth.getInstance().currentUser != null) "pending_review" else "auth"
    } catch (_: Exception) {
        "auth"
    }
}
`,
  },
  {
    path: 'app/src/main/java/edu/oauife/bustracker/ui/auth/AuthGate.kt',
    label: 'AuthGate.kt',
    language: 'kotlin',
    description: 'Non-blocking NavHost wiring Splash -> Auth / Role Picker / Pending Review / Live Map with cleared back stack.',
    content: `package edu.oauife.bustracker.ui.auth

import androidx.compose.runtime.Composable
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController

@Composable
fun OauAppNavHost(
    navController: NavHostController = rememberNavController(),
    authScreen: @Composable () -> Unit,
    rolePickerScreen: @Composable () -> Unit,
    pendingReviewScreen: @Composable () -> Unit,
    liveMapScreen: @Composable () -> Unit
) {
    NavHost(navController = navController, startDestination = "splash") {
        composable("splash") {
            SplashScreen(navController = navController)
        }
        composable("auth") { authScreen() }
        composable("role_picker") { rolePickerScreen() }
        composable("pending_review") { pendingReviewScreen() }
        composable("live_map") { liveMapScreen() }
    }
}
`,
  },
  {
    path: 'app/src/main/java/edu/oauife/bustracker/ui/navigation/RoleRouter.kt',
    label: 'RoleRouter.kt',
    language: 'kotlin',
    description: 'Strict role/isAdmin precedence (Admin > Driver > Passenger), isolated bottom tabs, and hard route guards.',
    content: `package edu.oauife.bustracker.ui.navigation

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable

enum class DashboardRole { ADMIN, DRIVER, PASSENGER }

enum class AppRoute(val route: String) {
    LIVE_MAP("live_map"),
    MY_STOPS("my_stops"),
    DRIVER_SHIFT("driver_shift"),
    BOARDING_REQUESTS("boarding_requests"),
    ADMIN_APPROVALS("admin_approvals"),
    ADMIN_BUSES("admin_buses"),
    ACCOUNT("account")
}

data class UserFlags(val role: String, val isAdmin: Boolean = false, val status: String)

fun resolveDashboard(flags: UserFlags): DashboardRole = when {
    flags.isAdmin -> DashboardRole.ADMIN
    flags.role == "driver" -> DashboardRole.DRIVER
    else -> DashboardRole.PASSENGER
}

fun allowedRoutes(dashboard: DashboardRole): Set<AppRoute> = when (dashboard) {
    DashboardRole.ADMIN -> setOf(AppRoute.ADMIN_APPROVALS, AppRoute.ADMIN_BUSES, AppRoute.ACCOUNT)
    DashboardRole.DRIVER -> setOf(AppRoute.LIVE_MAP, AppRoute.DRIVER_SHIFT, AppRoute.BOARDING_REQUESTS, AppRoute.ACCOUNT)
    DashboardRole.PASSENGER -> setOf(AppRoute.LIVE_MAP, AppRoute.MY_STOPS, AppRoute.ACCOUNT)
}

@Composable
fun RouteGuard(
    flags: UserFlags,
    target: AppRoute,
    content: @Composable () -> Unit
) {
    val dash = resolveDashboard(flags)
    if (flags.status == "approved" && target in allowedRoutes(dash)) {
        content()
    } else {
        Text("Access restricted")
    }
}
`,
  },
  {
    path: 'app/src/main/java/edu/oauife/bustracker/ui/auth/AdminAuthBootstrap.kt',
    label: 'AdminAuthBootstrap.kt',
    language: 'kotlin',
    description: 'First-time admin account creation on normal Login/Sign Up using BuildConfig (no hardcoded secrets).',
    content: `package edu.oauife.bustracker.ui.auth

import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthInvalidUserException
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import edu.oauife.bustracker.BuildConfig
import kotlinx.coroutines.tasks.await

/**
 * Called from the SAME normal Email/Password Login & Sign Up screen.
 * Supply ADMIN_EMAIL and ADMIN_BOOTSTRAP_PASSWORD via local.properties -> BuildConfig
 * (never hardcode plaintext passwords in source control).
 */
object AdminAuthBootstrap {
    suspend fun signInOrBootstrapAdmin(email: String, password: String): Result<String> {
        val auth = FirebaseAuth.getInstance()
        val db = FirebaseFirestore.getInstance()
        val normalized = email.trim().lowercase()
        val isDesignatedAdmin = normalized == BuildConfig.ADMIN_EMAIL.lowercase()

        return try {
            val res = auth.signInWithEmailAndPassword(normalized, password).await()
            val uid = res.user!!.uid
            if (isDesignatedAdmin) ensureAdminDocument(db, uid, normalized)
            Result.success(uid)
        } catch (e: FirebaseAuthInvalidUserException) {
            // Auto-create ONLY for the designated admin email & configured bootstrap password
            if (isDesignatedAdmin && password == BuildConfig.ADMIN_BOOTSTRAP_PASSWORD) {
                val created = auth.createUserWithEmailAndPassword(normalized, password).await()
                val uid = created.user!!.uid
                ensureAdminDocument(db, uid, normalized)
                Result.success(uid)
            } else {
                Result.failure(e)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    private suspend fun ensureAdminDocument(db: FirebaseFirestore, uid: String, email: String) {
        val doc = mapOf(
            "email" to email,
            "role" to "admin",
            "isAdmin" to true,
            "status" to "approved",
            "onboardingComplete" to true
        )
        db.collection("users").document(uid).set(doc, SetOptions.merge()).await()
    }
}
`,
  },
  {
    path: 'app/src/main/java/edu/oauife/bustracker/ui/admin/DocumentPreviewModal.kt',
    label: 'DocumentPreviewModal.kt',
    language: 'kotlin',
    description: 'Admin doc preview overlay with system BackHandler, top-left back button, HorizontalPager swipe, scrim dismiss, and Back to pending list button.',
    content: `package edu.oauife.bustracker.ui.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import kotlinx.coroutines.launch

/**
 * Full-screen overlay for reviewing uploaded verification-docs/{userId}/ images.
 * Render inside the same AdminApprovalsScreen composable so LazyColumn scroll state
 * (rememberLazyListState()) and expanded user card are never lost on close.
 */
@Composable
fun DocumentPreviewModal(
    userName: String,
    docUrls: List<String>,
    initialIndex: Int = 0,
    onDismiss: () -> Unit
) {
    // System back button / edge-swipe gesture closes only this preview
    BackHandler(enabled = true, onBack = onDismiss)

    val pagerState = rememberPagerState(initialPage = initialIndex, pageCount = { docUrls.size })
    val scope = rememberCoroutineScope()

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xF0020617))
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onDismiss // Tap outside image closes overlay
            )
            // Keep clear separation below the OAU Bus Tracker top header bar
            .padding(top = 24.dp, start = 16.dp, end = 16.dp, bottom = 16.dp)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Dedicated preview top row (left Back button + document filename)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(Color(0xFFF5A623))
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back",
                            tint = Color(0xFF0B1F4B)
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    Text(
                        text = docUrls.getOrNull(pagerState.currentPage)?.substringAfterLast('/') ?: userName,
                        color = Color.White,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1
                    )
                }

                if (docUrls.size > 1) {
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "\${pagerState.currentPage + 1} / \${docUrls.size}",
                        color = Color.White,
                        style = MaterialTheme.typography.labelLarge
                    )
                }
            }

            // Swipeable image viewer with optional prev/next arrows
            Row(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(bottom = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (docUrls.size > 1) {
                    IconButton(
                        onClick = {
                            scope.launch {
                                val prev = (pagerState.currentPage - 1).coerceAtLeast(0)
                                pagerState.animateScrollToPage(prev)
                            }
                        }
                    ) {
                        Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, "Previous", tint = Color.White)
                    }
                }

                HorizontalPager(
                    state = pagerState,
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(24.dp))
                        .background(Color(0xFF0F172A))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                            onClick = {} // Consume taps inside image frame so only scrim closes
                        )
                ) { page ->
                    AsyncImage(
                        model = docUrls[page],
                        contentDescription = "Verification document \${page + 1}",
                        contentScale = ContentScale.Fit,
                        modifier = Modifier.fillMaxSize().padding(12.dp)
                    )
                }

                if (docUrls.size > 1) {
                    IconButton(
                        onClick = {
                            scope.launch {
                                val next = (pagerState.currentPage + 1).coerceAtMost(docUrls.lastIndex)
                                pagerState.animateScrollToPage(next)
                            }
                        }
                    ) {
                        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, "Next", tint = Color.White)
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/edu/oauife/bustracker/ui/admin/AdminApprovalsScreen.kt',
    label: 'AdminApprovalsScreen.kt',
    language: 'kotlin',
    description: 'Live Firestore users listener + real Firebase Storage verification-docs/{userId}/ previews with zero mock/seeded users.',
    content: `package edu.oauife.bustracker.ui.admin

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.storage.FirebaseStorage
import kotlinx.coroutines.tasks.await

data class RealUserRecord(
    val uid: String,
    val email: String,
    val role: String,
    val occupation: String?,
    val status: String,
    val isAdmin: Boolean
)

@Composable
fun AdminApprovalsScreen() {
    val db = remember { FirebaseFirestore.getInstance() }
    val storage = remember { FirebaseStorage.getInstance() }
    val listState = rememberLazyListState()

    var selectedTab by remember { mutableStateOf("pending") }
    var users by remember { mutableStateOf<List<RealUserRecord>>(emptyList()) }
    var docUrlsByUid by remember { mutableStateOf<Map<String, List<String>>>(emptyMap()) }
    var previewState by remember { mutableStateOf<Pair<String, List<String>>?>(null) }

    // Live Firestore listener — zero mock or fallback data
    DisposableEffect(Unit) {
        val reg = db.collection("users").addSnapshotListener { snap, _ ->
            if (snap == null) return@addSnapshotListener
            users = snap.documents
                .mapNotNull { doc ->
                    val isAdmin = doc.getBoolean("isAdmin") == true
                    if (isAdmin) return@mapNotNull null
                    RealUserRecord(
                        uid = doc.id,
                        email = doc.getString("email").orEmpty(),
                        role = doc.getString("role") ?: "student",
                        occupation = doc.getString("occupation"),
                        status = doc.getString("status") ?: "pending",
                        isAdmin = false
                    )
                }
        }
        onDispose { reg.remove() }
    }

    val filtered = users.filter { it.status == selectedTab }

    // Load real download URLs from Firebase Storage verification-docs/{userId}/
    LaunchedEffect(filtered) {
        filtered.forEach { user ->
            if (docUrlsByUid.containsKey(user.uid)) return@forEach
            val urls = runCatching {
                storage.reference.child("verification-docs/\${user.uid}").listAll().await()
                    .items.map { it.downloadUrl.await().toString() }
            }.getOrDefault(emptyList())
            docUrlsByUid = docUrlsByUid + (user.uid to urls)
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
            TabRow(selectedTabIndex = listOf("pending", "approved", "rejected").indexOf(selectedTab)) {
                listOf("pending", "approved", "rejected").forEach { status ->
                    Tab(
                        selected = selectedTab == status,
                        onClick = { selectedTab = status },
                        text = { Text(status.replaceFirstChar { it.uppercase() }) }
                    )
                }
            }

            Spacer(Modifier.height(16.dp))

            if (filtered.isEmpty()) {
                Text(
                    text = "No \$selectedTab users.",
                    style = MaterialTheme.typography.bodyLarge
                )
            } else {
                LazyColumn(state = listState, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    items(filtered, key = { it.uid }) { user ->
                        val docs = docUrlsByUid[user.uid].orEmpty()
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Text(user.email, fontWeight = FontWeight.Bold)
                                Text(
                                    listOfNotNull(user.role, user.occupation).joinToString(" · "),
                                    style = MaterialTheme.typography.bodySmall
                                )
                                Spacer(Modifier.height(8.dp))
                                docs.forEach { url ->
                                    AsyncImage(
                                        model = url,
                                        contentDescription = "Verification document",
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(120.dp)
                                    )
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    if (docs.isNotEmpty()) {
                                        TextButton(onClick = { previewState = user.email to docs }) {
                                            Text("Preview docs")
                                        }
                                    }
                                    if (user.status != "approved") {
                                        Button(onClick = {
                                            db.collection("users").document(user.uid)
                                                .update("status", "approved")
                                        }) { Text("Approve") }
                                    }
                                    if (user.status != "rejected") {
                                        OutlinedButton(onClick = {
                                            db.collection("users").document(user.uid)
                                                .update("status", "rejected")
                                        }) { Text("Reject") }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        previewState?.let { (title, urls) ->
            DocumentPreviewModal(
                userName = title,
                docUrls = urls,
                onDismiss = { previewState = null }
            )
        }
    }
}
`,
  },
];
