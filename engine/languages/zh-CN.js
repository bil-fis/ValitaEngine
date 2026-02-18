/**
 * Valita Gal-game Engine - Chinese (Simplified) Language Pack
 * Version 0.0.1 alpha
 * 
 * Contains Chinese translations for the user interface.
 * This file is loaded dynamically based on browser language settings.
 * 
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 * 
 *     http://www.apache.org/licenses/LICENSE-2.0
 * 
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 * 
 * @author 林晚晚ss
 * @license Apache-2.0
 */

// Store language data in global namespace
window.__langData = {
    /**
     * Control button translations
     * Each button has an ID and corresponding text label
     */
    "ctrlButtons": [
        { "id": "prev", "text": "Previous" },
        { "id": "next", "text": "Next" },
        { "id": "skip", "text": "Skip" },
        { "id": "revoice", "text": "Replay" },
        { "id": "mute", "text": "Mute" },
        { "id": "history", "text": "History" },
        { "id": "settings", "text": "Settings" },
        { "id": "save", "text": "Save" },
        { "id": "load", "text": "Load" },
        { "id": "quit", "text": "Quit" }
    ]
};

/**
 * Notify the engine that the language file has loaded
 * This callback is defined in valita.main.js
 */
if (window.__onLanguageLoaded) {
    window.__onLanguageLoaded('zh-CN', window.__langData);
}