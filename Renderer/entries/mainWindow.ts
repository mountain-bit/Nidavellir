import '../styles/main.generated.css'
import '../../Utils/ui/icons'

import cytoscape from 'cytoscape/dist/cytoscape.esm.mjs'
import { createApp } from 'vue'

import { type CytoscapeFactory, registerCytoscapeFactory } from '../../Modules/Graph'
import MainApp from '../components/layout/MainApp.vue'

registerCytoscapeFactory(cytoscape as CytoscapeFactory)

createApp(MainApp).mount('#app')
