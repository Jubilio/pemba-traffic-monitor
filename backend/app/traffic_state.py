"""Shared state for real-time traffic data.

This module provides a global dictionary to store vehicle counts per road segment,
allowing the routing engine to access simulator data without circular imports.
"""

from typing import Dict, Tuple

# Stores mapping of (u, v) node ID pairs to the current number of vehicles reporting on that edge.
edge_counts: Dict[Tuple[int, int], int] = {}
