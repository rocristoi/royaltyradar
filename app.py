"""Royalty Radar UI: three screens.

    streamlit run app.py
"""

import streamlit as st

from royaltyradar.config import settings
from royaltyradar.loader import load_dir

st.set_page_config(page_title="Royalty Radar", page_icon="📡", layout="wide")
st.title("📡 Royalty Radar")
st.caption(f"Tarif mediu presupus: {settings.rate_eur_per_stream} € / ascultare (ipoteză)")

with st.sidebar:
    st.header("Import")
    data_dir = st.text_input("Folder cu CSV-uri", "data")
    # TODO: st.file_uploader for the 3 CSVs as an alternative to a folder.

frames = load_dir(data_dir)
st.sidebar.write({name: len(df) for name, df in frames.items()})

map_tab, issues_tab, detail_tab = st.tabs(["① Harta", "② Top probleme", "③ Detaliu piesă"])

with map_tab:
    st.subheader("Bani blocați pe fiecare țară")
    st.info("TODO(H8-H14): choropleth with totals_by_territory (Plan B: sorted table).")

with issues_tab:
    st.subheader("Top probleme, sortate după €")
    st.info("TODO(H8-H14): table of Issue rows, sorted by blocked_eur.")

with detail_tab:
    st.subheader("Detaliul unei piese")
    st.info("TODO(H8-H14): catalog vs. registrations per territory.")
    if st.button("Rezolvă", type="primary", disabled=True):
        pass  # TODO(H14-H16): resolve.draft_correction
