"""
Preprocessing package for Cash Logical.

This package cleans and standardizes uploaded transaction CSV files.
"""

from .loader import load_and_validate_csv

__all__ = [
    "load_and_validate_csv"
]