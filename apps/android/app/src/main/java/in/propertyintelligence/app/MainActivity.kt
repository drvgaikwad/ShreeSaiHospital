package com.propertyintelligence.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Navy = Color(0xFF172D46)
private val Blue = Color(0xFF3478C9)
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); setContent { PropertyHome() } }
}
@Composable
fun PropertyHome() {
    var query by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    MaterialTheme(colorScheme = lightColorScheme(primary = Blue, background = Color(0xFFF4F6F9))) {
        Column(Modifier.fillMaxSize().background(Color(0xFFF4F6F9)).padding(20.dp)) {
            Text("INDIA PROPERTY INTELLIGENCE", color = Blue, fontSize = 12.sp)
            Spacer(Modifier.height(24.dp))
            Text("Understand a property. Verify the evidence.", color = Navy, fontSize = 28.sp, lineHeight = 34.sp)
            Spacer(Modifier.height(8.dp))
            Text("Evidence-led property research across India.", color = Color(0xFF68788B))
            Spacer(Modifier.height(24.dp))
            OutlinedTextField(value = query, onValueChange = { query = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Address, survey number or CTS number") }, shape = RoundedCornerShape(14.dp))
            Spacer(Modifier.height(10.dp))
            Button(onClick = { message = "Connect an authorised government data source to enable live search." }, modifier = Modifier.fillMaxWidth()) { Text("Search properties") }
            if (message.isNotEmpty()) Text(message, color = Navy, modifier = Modifier.padding(top = 12.dp))
            Spacer(Modifier.height(26.dp))
            FeatureCard("Property documents", "Organise source files and trace extracted facts to pages.")
            FeatureCard("Ownership timeline", "Review dated events while preserving the historical record.")
            FeatureCard("Evidence integrity", "AI extraction is an aid, not proof of ownership.")
            Spacer(Modifier.weight(1f))
            Text("Initial app scaffold · Live data connections not enabled", color = Color(0xFF68788B), fontSize = 12.sp)
        }
    }
}
@Composable
private fun FeatureCard(title: String, detail: String) {
    Card(Modifier.fillMaxWidth().padding(bottom = 12.dp), shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
        Column(Modifier.padding(18.dp)) { Text(title, color = Navy, fontSize = 17.sp); Spacer(Modifier.height(5.dp)); Text(detail, color = Color(0xFF68788B), fontSize = 13.sp) }
    }
}
