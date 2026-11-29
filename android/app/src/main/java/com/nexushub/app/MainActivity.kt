package com.nexushub.app

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.fragment.app.FragmentActivity
import com.nexushub.app.ui.NexusAppRoot

/**
 * Extends FragmentActivity (not plain ComponentActivity) so AndroidX BiometricPrompt
 * can attach cleanly to the activity lifecycle.
 */
class MainActivity : FragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            NexusAppRoot()
        }
    }
}
