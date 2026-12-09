package com.propertyintelligence.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowForward
import androidx.compose.material.icons.filled.ArrowOutward
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Sparkles
import androidx.compose.material.icons.filled.Wallet
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

private val Ink = Color(0xFF193449)
private val Muted = Color(0xFF7C8D98)
private val Teal = Color(0xFF21796F)
private val Canvas = Color(0xFFF4F7F7)
private val Line = Color(0xFFE2E9E9)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { BhoomiTraceApp() }
    }
}

@Composable
private fun BhoomiTraceApp() {
    var query by remember { mutableStateOf("") }
    var mode by remember { mutableStateOf("Chat") }
    var tab by remember { mutableStateOf("Home") }
    var message by remember { mutableStateOf("") }
    var promptIndex by remember { mutableIntStateOf(0) }
    val chatPrompts = listOf(
        "Find a property by survey, gat or CTS number",
        "What records are available for this village?",
        "Trace the recorded history of this property",
        "Find 7/12, 8A and mutation records",
        "What should I examine before buying?"
    )
    val mapPrompts = listOf(
        "Search a village or full address",
        "Explore parcels around this location",
        "Find survey boundaries for this village",
        "Locate a CTS number on the map"
    )
    val prompts = if (mode == "Chat") chatPrompts else mapPrompts

    LaunchedEffect(mode, query) {
        if (query.isBlank()) {
            while (true) {
                delay(3200)
                promptIndex = (promptIndex + 1) % prompts.size
            }
        }
    }

    MaterialTheme(
        colorScheme = lightColorScheme(primary = Teal, background = Canvas, surface = Color.White)
    ) {
        Scaffold(
            containerColor = Canvas,
            bottomBar = {
                NavigationBar(containerColor = Color.White, tonalElevation = 8.dp) {
                    listOf(
                        Triple("Home", Icons.Filled.Home, "Discover"),
                        Triple("Map", Icons.Filled.Map, "Explore"),
                        Triple("Ask", Icons.Filled.Sparkles, "Ask"),
                        Triple("Records", Icons.Filled.Description, "Records"),
                        Triple("Plans", Icons.Filled.Wallet, "Plans")
                    ).forEach { (label, icon, title) ->
                        NavigationBarItem(
                            selected = tab == label,
                            onClick = {
                                tab = label
                                if (label == "Map") mode = "Map"
                                if (label == "Ask") mode = "Chat"
                                if (label == "Ask" || label == "Map") query = ""
                                message = when (label) {
                                    "Records" -> "Document workspace is being connected."
                                    "Plans" -> "Research plans and service pricing."
                                    else -> ""
                                }
                            },
                            icon = { Icon(icon, contentDescription = title) },
                            label = { Text(title, fontSize = 10.sp) }
                        )
                    }
                }
            }
        ) { padding ->
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 10.dp, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(Teal), contentAlignment = Alignment.Center) {
                                Icon(Icons.Filled.Layers, null, tint = Color.White)
                            }
                            Column {
                                Text("BhoomiTrace", color = Ink, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                                Text("PROPERTY INTELLIGENCE", color = Muted, fontSize = 8.sp, letterSpacing = 1.2.sp)
                            }
                        }
                        IconButton(onClick = { message = "Navigation: Discover · Explore map · Evidence review · Plans" }) {
                            Icon(Icons.Filled.Menu, contentDescription = "Menu", tint = Ink)
                        }
                    }
                }
                item {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                        Icon(Icons.Filled.Sparkles, null, tint = Teal, modifier = Modifier.size(16.dp))
                        Text("YOUR PROPERTY RESEARCH WORKSPACE", color = Teal, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                    }
                    Spacer(Modifier.height(12.dp))
                    AnimatedContent(targetState = promptIndex % 3, label = "dynamic-headline") { index ->
                        Text(
                            listOf("What do you want to understand about this property?", "Which property record are you looking for?", "Let's investigate the records, not guess the answer.")[index],
                            color = Ink, fontSize = 27.sp, lineHeight = 33.sp, fontWeight = FontWeight.Bold
                        )
                    }
                    Spacer(Modifier.height(7.dp))
                    Text("Search locations and property identifiers. Follow every finding back to its source.", color = Muted, fontSize = 12.sp, lineHeight = 19.sp)
                }
                item {
                    Card(
                        shape = RoundedCornerShape(18.dp),
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        elevation = CardDefaults.cardElevation(defaultElevation = 3.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(Modifier.padding(15.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Filled.Sparkles, null, tint = Teal, modifier = Modifier.size(17.dp))
                                Spacer(Modifier.width(7.dp))
                                Text(if (mode == "Chat") "Ask BhoomiTrace · Maharashtra" else "Explore the map · Maharashtra", color = Teal, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                            }
                            Spacer(Modifier.height(12.dp))
                            BasicTextField(
                                value = query,
                                onValueChange = { query = it; message = "" },
                                modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = 68.dp),
                                textStyle = LocalTextStyle.current.copy(color = Ink, fontSize = 15.sp, lineHeight = 22.sp),
                                decorationBox = { inner ->
                                    Box {
                                        if (query.isEmpty()) {
                                            Text(prompts[promptIndex % prompts.size], color = Muted, fontSize = 15.sp, lineHeight = 22.sp)
                                        }
                                        inner()
                                    }
                                }
                            )
                            Spacer(Modifier.height(12.dp))
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    listOf("Chat", "Map").forEach { item ->
                                        FilterChip(
                                            selected = mode == item,
                                            onClick = { mode = item; promptIndex = 0; message = "" },
                                            label = { Text(item, fontSize = 11.sp) },
                                            leadingIcon = { Icon(if (item == "Chat") Icons.Filled.Sparkles else Icons.Filled.Map, null, modifier = Modifier.size(15.dp)) }
                                        )
                                    }
                                }
                                FilledIconButton(
                                    onClick = {
                                        message = if (query.trim().length < 3) "Enter a location or property identifier to begin." else "Search service connection is pending. No live government search has been performed."
                                    },
                                    enabled = query.isNotBlank(),
                                    colors = IconButtonDefaults.filledIconButtonColors(containerColor = Teal, contentColor = Color.White)
                                ) { Icon(Icons.Filled.ArrowOutward, contentDescription = "Search") }
                            }
                        }
                    }
                    if (message.isNotBlank()) {
                        Text(message, color = Muted, fontSize = 11.sp, modifier = Modifier.padding(top = 8.dp))
                    }
                }
                item {
                    Text("QUICK PROPERTY TASKS", color = Muted, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                    Spacer(Modifier.height(9.dp))
                    val tasks = listOf(
                        Triple(Icons.Filled.LocationOn, "Find by location", "Village, locality or address"),
                        Triple(Icons.Filled.Search, "Survey / CTS search", "Survey, gat, CTS or ULPIN"),
                        Triple(Icons.Filled.Description, "Explore land records", "7/12, 8A, mutation and more"),
                        Triple(Icons.Filled.Security, "Before you buy", "Build a document checklist")
                    )
                    tasks.chunked(2).forEach { rowItems ->
                        Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                            rowItems.forEach { (icon, title, subtitle) ->
                                Card(
                                    modifier = Modifier.weight(1f).clickable {
                                        query = when (title) {
                                            "Find by location" -> "Find a property by village, locality or address"
                                            "Survey / CTS search" -> "Find a property using its survey, gat or CTS number"
                                            "Explore land records" -> "Which land records are available for this property?"
                                            else -> "Prepare a due-diligence checklist for this property"
                                        }
                                    },
                                    shape = RoundedCornerShape(13.dp),
                                    colors = CardDefaults.cardColors(containerColor = Color.White)
                                ) {
                                    Column(Modifier.padding(12.dp)) {
                                        Icon(icon, null, tint = Teal, modifier = Modifier.size(20.dp))
                                        Spacer(Modifier.height(9.dp))
                                        Text(title, color = Ink, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                                        Spacer(Modifier.height(3.dp))
                                        Text(subtitle, color = Muted, fontSize = 9.sp, lineHeight = 13.sp)
                                    }
                                }
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                    }
                }
                item {
                    Text("GEOGRAPHIC DISCOVERY", color = Teal, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                    Spacer(Modifier.height(5.dp))
                    Text("Start from the place, not just the paperwork.", color = Ink, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(10.dp))
                    Box(
                        Modifier.fillMaxWidth().height(155.dp).clip(RoundedCornerShape(15.dp))
                            .background(Color(0xFFE5EEEE)).border(1.dp, Line, RoundedCornerShape(15.dp))
                            .clickable { mode = "Map"; tab = "Map"; query = "Explore property records around Thane, Maharashtra" },
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Icon(Icons.Filled.Explore, null, tint = Teal, modifier = Modifier.size(29.dp))
                            Spacer(Modifier.height(7.dp))
                            Text("Explore Maharashtra", color = Ink, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                            Text("Illustrative preview · parcel layers not connected", color = Muted, fontSize = 9.sp)
                        }
                    }
                }
                item {
                    Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(13.dp)).background(Color(0xFFEAF3EF)).padding(14.dp)) {
                        Icon(Icons.Filled.Security, null, tint = Teal)
                        Column {
                            Text("Information is not a title certificate.", color = Ink, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.height(4.dp))
                            Text("Search results and extracted facts are informational. Government documents, reviewed facts and legal conclusions are kept distinct.", color = Muted, fontSize = 10.sp, lineHeight = 15.sp)
                        }
                    }
                }
            }
        }
    }
}
